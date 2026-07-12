import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  boundingBox,
  computeDeliveryFee,
  decimalToNumber,
  effectiveFoodRadiusKm,
  haversineKm,
} from '../../geo/geo';
import { isStoreOpenNow } from '../../common/store-hours';

@Injectable()
export class PublicStoresService {
  constructor(private readonly prisma: PrismaService) {}

  async nearby(opts: { lat: number; lng: number; radiusKm: number; limit?: number }) {
    const limit = opts.limit ?? 30;
    const bbox = boundingBox(opts.lat, opts.lng, opts.radiusKm);
    const candidates = await this.prisma.store.findMany({
      where: {
        status: 'ACTIVE',
        isOpen: true,
        latitude: { gte: bbox.latMin, lte: bbox.latMax },
        longitude: { gte: bbox.lngMin, lte: bbox.lngMax },
      },
      take: limit * 3, // refine candidates allow extra
      select: {
        id: true,
        slug: true,
        name: true,
        logoUrl: true,
        bannerUrl: true,
        address: true,
        latitude: true,
        longitude: true,
        deliveryEtaMinutes: true,
        deliveryBaseFee: true,
        deliveryRadiusKm: true,
        openingHours: true,
      },
    });

    const refined = candidates
      .map((s) => {
        const lat = decimalToNumber(s.latitude);
        const lng = decimalToNumber(s.longitude);
        if (lat === null || lng === null) return null;
        // Outside its working hours → don't surface (manual isOpen already filtered in SQL).
        if (!isStoreOpenNow(s.openingHours)) return null;
        const d = haversineKm({ lat: opts.lat, lng: opts.lng }, { lat, lng });
        // Buyer's "near me" cap AND the store's own service radius must hold —
        // a store that won't deliver this far should not surface.
        if (d > opts.radiusKm) return null;
        if (d > effectiveFoodRadiusKm(s.deliveryRadiusKm, null)) return null;
        return {
          id: s.id,
          slug: s.slug,
          name: s.name,
          logoUrl: s.logoUrl,
          bannerUrl: s.bannerUrl,
          address: s.address,
          deliveryEtaMinutes: s.deliveryEtaMinutes,
          deliveryBaseFee: decimalToNumber(s.deliveryBaseFee),
          distanceKm: Math.round(d * 10) / 10,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit);

    // Attach each store's aggregated rating (verified/visible reviews).
    const ratings = await this.ratingsFor(refined.map((s) => s.id));
    return refined.map((s) => ({
      ...s,
      ratingAvg: ratings.get(s.id)?.avg ?? 0,
      ratingCount: ratings.get(s.id)?.count ?? 0,
    }));
  }

  /**
   * General restaurant/shop list for the home "Restoranlar" section — ALL open
   * ACTIVE stores (not gated by the buyer's delivery radius, unlike `nearby`).
   * When geo is supplied we sort nearest-first and show distance; otherwise the
   * most-popular (by rating) lead. Deliverability is still enforced at checkout.
   */
  async list(opts: {
    lat?: number;
    lng?: number;
    limit?: number;
    q?: string;
    categorySlug?: string;
  }) {
    const limit = opts.limit ?? 30;
    const hasGeo = opts.lat !== undefined && opts.lng !== undefined;

    // Category filter → stores that sell at least one active, in-stock product
    // in this category (or any of its descendants). Unknown slug → no stores.
    let categoryIds: string[] | null = null;
    if (opts.categorySlug) {
      const cat = await this.prisma.category.findUnique({
        where: { slug: opts.categorySlug },
        select: { id: true },
      });
      if (!cat) return [];
      categoryIds = await this.descendantCategoryIds(cat.id);
    }

    const stores = await this.prisma.store.findMany({
      where: {
        status: 'ACTIVE',
        isOpen: true,
        ...(opts.q ? { name: { contains: opts.q } } : {}),
        ...(categoryIds
          ? {
              OR: [
                // Store directly assigned to this category (or a descendant).
                { categoryId: { in: categoryIds } },
                // …or it sells a product in that category.
                {
                  offers: {
                    some: {
                      isActive: true,
                      stock: { gt: 0 },
                      variant: {
                        product: { status: 'ACTIVE', categoryId: { in: categoryIds } },
                      },
                    },
                  },
                },
              ],
            }
          : {}),
      },
      take: 200,
      select: {
        id: true,
        slug: true,
        name: true,
        logoUrl: true,
        bannerUrl: true,
        address: true,
        latitude: true,
        longitude: true,
        openingHours: true,
        deliveryEtaMinutes: true,
        deliveryBaseFee: true,
      },
    });

    // Only stores that can actually take an order right now.
    const openStores = stores.filter((s) => isStoreOpenNow(s.openingHours));
    const ratings = await this.ratingsFor(openStores.map((s) => s.id));

    const mapped = openStores.map((s) => {
      const lat = decimalToNumber(s.latitude);
      const lng = decimalToNumber(s.longitude);
      const distanceKm =
        hasGeo && lat !== null && lng !== null
          ? Math.round(
              haversineKm({ lat: opts.lat!, lng: opts.lng! }, { lat, lng }) * 10,
            ) / 10
          : null;
      return {
        id: s.id,
        slug: s.slug,
        name: s.name,
        logoUrl: s.logoUrl,
        bannerUrl: s.bannerUrl,
        address: s.address,
        openNow: true,
        deliveryEtaMinutes: s.deliveryEtaMinutes,
        deliveryBaseFee: decimalToNumber(s.deliveryBaseFee),
        distanceKm,
        ratingAvg: ratings.get(s.id)?.avg ?? 0,
        ratingCount: ratings.get(s.id)?.count ?? 0,
      };
    });

    mapped.sort((a, b) => {
      if (hasGeo) return (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity);
      if (b.ratingAvg !== a.ratingAvg) return b.ratingAvg - a.ratingAvg;
      return b.ratingCount - a.ratingCount;
    });

    return mapped.slice(0, limit);
  }

  /**
   * Editorially-curated "top restaurants" for the home slider. Admin flags a
   * store featured + gives it a rank; here we return ACTIVE featured stores in
   * rank order. Unlike `nearby`, this is location-independent (it's a promoted
   * shelf) — but when geo is supplied we still surface distance + open-now so
   * the card can show them. Ordering is gated at checkout, not here.
   */
  async featured(opts: { lat?: number; lng?: number; limit?: number }) {
    const limit = opts.limit ?? 12;
    const stores = await this.prisma.store.findMany({
      where: { status: 'ACTIVE', isFeatured: true },
      orderBy: [{ featuredRank: 'asc' }, { approvedAt: 'desc' }],
      take: limit,
      select: {
        id: true,
        slug: true,
        name: true,
        logoUrl: true,
        bannerUrl: true,
        address: true,
        latitude: true,
        longitude: true,
        isOpen: true,
        openingHours: true,
        deliveryEtaMinutes: true,
        deliveryBaseFee: true,
      },
    });

    const ratings = await this.ratingsFor(stores.map((s) => s.id));
    const hasGeo = opts.lat !== undefined && opts.lng !== undefined;
    return stores.map((s) => {
      const lat = decimalToNumber(s.latitude);
      const lng = decimalToNumber(s.longitude);
      const distanceKm =
        hasGeo && lat !== null && lng !== null
          ? Math.round(
              haversineKm({ lat: opts.lat!, lng: opts.lng! }, { lat, lng }) * 10,
            ) / 10
          : null;
      return {
        id: s.id,
        slug: s.slug,
        name: s.name,
        logoUrl: s.logoUrl,
        bannerUrl: s.bannerUrl,
        address: s.address,
        openNow: s.isOpen && isStoreOpenNow(s.openingHours),
        deliveryEtaMinutes: s.deliveryEtaMinutes,
        deliveryBaseFee: decimalToNumber(s.deliveryBaseFee),
        distanceKm,
        ratingAvg: ratings.get(s.id)?.avg ?? 0,
        ratingCount: ratings.get(s.id)?.count ?? 0,
      };
    });
  }

  async getBySlug(slug: string) {
    const store = await this.prisma.store.findUnique({
      where: { slug },
      include: {
        offers: {
          where: { isActive: true, stock: { gt: 0 } },
          take: 1, // existence check
          select: { id: true },
        },
      },
    });
    if (!store || store.status !== 'ACTIVE') {
      throw new NotFoundException("Do'kon topilmadi");
    }
    const rating = (await this.ratingsFor([store.id])).get(store.id);
    return {
      id: store.id,
      slug: store.slug,
      name: store.name,
      description: store.description,
      logoUrl: store.logoUrl,
      bannerUrl: store.bannerUrl,
      phone: store.phone,
      address: store.address,
      latitude: decimalToNumber(store.latitude),
      longitude: decimalToNumber(store.longitude),
      isOpen: store.isOpen,
      openingHours: store.openingHours,
      deliveryEtaMinutes: store.deliveryEtaMinutes,
      deliveryBaseFee: decimalToNumber(store.deliveryBaseFee),
      deliveryPerKmFee: decimalToNumber(store.deliveryPerKmFee),
      deliveryRadiusKm: store.deliveryRadiusKm,
      minOrderAmount: decimalToNumber(store.minOrderAmount),
      hasActiveOffers: store.offers.length > 0,
      ratingAvg: rating?.avg ?? 0,
      ratingCount: rating?.count ?? 0,
    };
  }

  /**
   * A single store's menu — every ACTIVE product that has an in-stock, active
   * offer at this store, grouped by its category (taomlar / ichimliklar /
   * desertlar…). This powers the "restaurant page": pick a store on the home
   * screen, then browse only that store's dishes.
   *
   * One item per product (the store's cheapest in-stock offer represents it);
   * the item carries an `offerId` so the client can add it straight to the
   * cart. `variantCount > 1` tells the UI to open the product page for the
   * full variant/offer picker instead of a one-tap add.
   */
  async menu(slug: string, geo?: { lat: number; lng: number }) {
    const store = await this.prisma.store.findUnique({ where: { slug } });
    if (!store || store.status !== 'ACTIVE') {
      throw new NotFoundException("Do'kon topilmadi");
    }

    // Deliverability + fee/distance for the header (real math, same as nearby).
    const sLat = decimalToNumber(store.latitude);
    const sLng = decimalToNumber(store.longitude);
    const openNow = store.isOpen && isStoreOpenNow(store.openingHours);
    let distanceKm: number | null = null;
    let deliveryFee: number | null = null;
    let deliverable = openNow;
    if (geo && sLat !== null && sLng !== null) {
      const d = haversineKm(geo, { lat: sLat, lng: sLng });
      const radius = effectiveFoodRadiusKm(store.deliveryRadiusKm, null);
      if (d > radius) deliverable = false;
      deliveryFee = computeDeliveryFee(
        d,
        {
          baseFee: decimalToNumber(store.deliveryBaseFee),
          perKmFee: decimalToNumber(store.deliveryPerKmFee),
        },
        { baseFee: null, perKmFee: null },
      );
      distanceKm = Math.round(d * 10) / 10;
    }

    const products = await this.prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        variants: {
          some: {
            offers: { some: { storeId: store.id, isActive: true, stock: { gt: 0 } } },
          },
        },
      },
      include: {
        category: { select: { id: true, slug: true, name: true, sortOrder: true } },
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        variants: {
          include: {
            offers: {
              where: { storeId: store.id, isActive: true, stock: { gt: 0 } },
              orderBy: { price: 'asc' },
            },
          },
        },
      },
    });

    type MenuItem = {
      productId: string;
      slug: string;
      title: string;
      description: string | null;
      imageUrl: string | null;
      ratingAvg: number;
      ratingCount: number;
      offerId: string;
      price: number;
      oldPrice: number | null;
      stock: number;
      variantCount: number;
    };
    const byCat = new Map<
      string,
      { id: string; slug: string; name: string; sortOrder: number; items: MenuItem[] }
    >();

    for (const p of products) {
      const offers = p.variants.flatMap((v) => v.offers);
      if (offers.length === 0) continue;
      // Cheapest in-stock offer at this store represents the dish.
      const best = offers.reduce((a, b) =>
        (decimalToNumber(a.price) ?? Infinity) <= (decimalToNumber(b.price) ?? Infinity) ? a : b,
      );
      const c = p.category;
      if (!byCat.has(c.id)) {
        byCat.set(c.id, { id: c.id, slug: c.slug, name: c.name, sortOrder: c.sortOrder, items: [] });
      }
      byCat.get(c.id)!.items.push({
        productId: p.id,
        slug: p.slug,
        title: p.title,
        description: p.description,
        imageUrl: p.images[0]?.url ?? null,
        ratingAvg: decimalToNumber(p.ratingAvg) ?? 0,
        ratingCount: p.ratingCount,
        offerId: best.id,
        price: decimalToNumber(best.price)!,
        oldPrice: decimalToNumber(best.oldPrice),
        stock: best.stock,
        variantCount: p.variants.length,
      });
    }

    const categories = [...byCat.values()]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        items: c.items.sort((x, y) => x.title.localeCompare(y.title)),
      }));

    const rating = (await this.ratingsFor([store.id])).get(store.id);
    const bundles = await this.storeBundles(store.id);

    return {
      store: {
        id: store.id,
        slug: store.slug,
        name: store.name,
        description: store.description,
        logoUrl: store.logoUrl,
        bannerUrl: store.bannerUrl,
        phone: store.phone,
        address: store.address,
        isOpen: store.isOpen,
        openNow,
        deliverable,
        distanceKm,
        deliveryFee,
        deliveryEtaMinutes: store.deliveryEtaMinutes,
        deliveryBaseFee: decimalToNumber(store.deliveryBaseFee),
        minOrderAmount: decimalToNumber(store.minOrderAmount),
        ratingAvg: rating?.avg ?? 0,
        ratingCount: rating?.count ?? 0,
      },
      bundles,
      itemCount: categories.reduce((n, c) => n + c.items.length, 0),
      categories,
    };
  }

  /** Active bundles for a store, with per-item availability + a summed price. */
  private async storeBundles(storeId: string) {
    const rows = await this.prisma.bundle.findMany({
      where: { storeId, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      include: {
        items: {
          include: {
            offer: {
              select: {
                id: true,
                price: true,
                stock: true,
                isActive: true,
                variant: {
                  select: {
                    product: {
                      select: {
                        title: true,
                        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    return rows
      .map((b) => {
        const items = b.items.map((it) => ({
          offerId: it.offerId,
          qty: it.qty,
          title: it.offer.variant.product.title,
          imageUrl: it.offer.variant.product.images[0]?.url ?? null,
          price: decimalToNumber(it.offer.price) ?? 0,
          stock: it.offer.stock,
          available: it.offer.isActive && it.offer.stock >= it.qty,
        }));
        const totalPrice = items.reduce((sum, it) => sum + it.price * it.qty, 0);
        return {
          id: b.id,
          name: b.name,
          description: b.description,
          imageUrl: b.imageUrl ?? items.find((it) => it.imageUrl)?.imageUrl ?? null,
          itemCount: items.reduce((n, it) => n + it.qty, 0),
          totalPrice,
          available: items.length > 0 && items.every((it) => it.available),
          items,
        };
      })
      .filter((b) => b.items.length > 0);
  }

  /** A category id plus every descendant id (any depth). Categories are few, so
   *  we load the (id, parentId) pairs once and walk the tree in memory. */
  private async descendantCategoryIds(rootId: string): Promise<string[]> {
    const all = await this.prisma.category.findMany({
      select: { id: true, parentId: true },
    });
    const childrenOf = new Map<string, string[]>();
    for (const c of all) {
      if (c.parentId) {
        const arr = childrenOf.get(c.parentId) ?? [];
        arr.push(c.id);
        childrenOf.set(c.parentId, arr);
      }
    }
    const ids = [rootId];
    const queue = [rootId];
    while (queue.length) {
      const cur = queue.shift()!;
      for (const ch of childrenOf.get(cur) ?? []) {
        ids.push(ch);
        queue.push(ch);
      }
    }
    return ids;
  }

  /** Aggregate visible-review ratings for a set of stores → id → {avg,count}. */
  private async ratingsFor(
    storeIds: string[],
  ): Promise<Map<string, { avg: number; count: number }>> {
    const map = new Map<string, { avg: number; count: number }>();
    if (storeIds.length === 0) return map;
    const rows = await this.prisma.review.groupBy({
      by: ['storeId'],
      where: { storeId: { in: storeIds }, isVisible: true },
      _avg: { rating: true },
      _count: { _all: true },
    });
    for (const r of rows) {
      map.set(r.storeId, {
        avg: r._avg.rating ? Math.round(r._avg.rating * 10) / 10 : 0,
        count: r._count._all,
      });
    }
    return map;
  }
}
