import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { decimalToNumber } from '../../geo/geo';
import { CreateBundleDto } from './dto/create-bundle.dto';
import { UpdateBundleDto } from './dto/update-bundle.dto';
import { AddBundleItemDto } from './dto/add-bundle-item.dto';

/**
 * Admin CRUD for store bundles ("to'plam"). A bundle belongs to one store and
 * holds that store's offers (offer × qty). On the customer side, adding a
 * bundle pushes every item into the cart at once (see CartService.addBundle).
 */
@Injectable()
export class AdminBundlesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: { storeId?: string; q?: string; page?: number; pageSize?: number }) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 20;
    const where: Prisma.BundleWhereInput = {
      ...(query.storeId ? { storeId: query.storeId } : {}),
      ...(query.q ? { name: { contains: query.q } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.bundle.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          store: { select: { id: true, name: true } },
          _count: { select: { items: true } },
        },
      }),
      this.prisma.bundle.count({ where }),
    ]);
    return {
      data: rows.map((b) => ({
        id: b.id,
        name: b.name,
        description: b.description,
        imageUrl: b.imageUrl,
        isActive: b.isActive,
        sortOrder: b.sortOrder,
        store: b.store,
        itemCount: b._count.items,
        createdAt: b.createdAt,
      })),
      meta: {
        page,
        limit: pageSize,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
      },
    };
  }

  async get(id: string) {
    const b = await this.prisma.bundle.findUnique({
      where: { id },
      include: {
        store: { select: { id: true, name: true, slug: true } },
        items: {
          orderBy: { id: 'asc' },
          include: {
            offer: {
              select: {
                id: true,
                price: true,
                stock: true,
                isActive: true,
                variant: {
                  select: {
                    sku: true,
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
    if (!b) throw new NotFoundException("To'plam topilmadi");
    const items = b.items.map((it) => ({
      id: it.id,
      offerId: it.offerId,
      qty: it.qty,
      title: it.offer.variant.product.title,
      sku: it.offer.variant.sku,
      imageUrl: it.offer.variant.product.images[0]?.url ?? null,
      price: decimalToNumber(it.offer.price) ?? 0,
      stock: it.offer.stock,
      isActive: it.offer.isActive,
    }));
    return {
      id: b.id,
      name: b.name,
      description: b.description,
      imageUrl: b.imageUrl,
      isActive: b.isActive,
      sortOrder: b.sortOrder,
      store: b.store,
      items,
      totalPrice: items.reduce((s, it) => s + it.price * it.qty, 0),
    };
  }

  async create(dto: CreateBundleDto) {
    const store = await this.prisma.store.findUnique({ where: { id: dto.storeId } });
    if (!store) throw new NotFoundException("Do'kon topilmadi");
    if (store.status !== 'ACTIVE') {
      throw new BadRequestException("Faqat ACTIVE do'kon uchun to'plam yaratish mumkin");
    }
    const b = await this.prisma.bundle.create({
      data: {
        storeId: dto.storeId,
        name: dto.name,
        description: dto.description,
        imageUrl: dto.imageUrl,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    return this.get(b.id);
  }

  async update(id: string, dto: UpdateBundleDto) {
    await this.ensure(id);
    await this.prisma.bundle.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.imageUrl !== undefined && { imageUrl: dto.imageUrl }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
      },
    });
    return this.get(id);
  }

  async remove(id: string) {
    await this.ensure(id);
    await this.prisma.bundle.delete({ where: { id } });
    return { ok: true };
  }

  async addItem(bundleId: string, dto: AddBundleItemDto) {
    const bundle = await this.ensure(bundleId);
    const offer = await this.prisma.sellerOffer.findUnique({
      where: { id: dto.offerId },
      select: { id: true, storeId: true },
    });
    if (!offer) throw new NotFoundException('Mahsulot (offer) topilmadi');
    if (offer.storeId !== bundle.storeId) {
      throw new BadRequestException("Bu mahsulot to'plam do'koniga tegishli emas");
    }
    await this.prisma.bundleItem.upsert({
      where: { bundleId_offerId: { bundleId, offerId: dto.offerId } },
      create: { bundleId, offerId: dto.offerId, qty: dto.qty ?? 1 },
      update: { qty: dto.qty ?? 1 },
    });
    return this.get(bundleId);
  }

  async removeItem(bundleId: string, itemId: string) {
    const item = await this.prisma.bundleItem.findUnique({ where: { id: itemId } });
    if (!item || item.bundleId !== bundleId) {
      throw new NotFoundException("To'plam elementi topilmadi");
    }
    await this.prisma.bundleItem.delete({ where: { id: itemId } });
    return this.get(bundleId);
  }

  /** Active offers of a store — the picker for "attach product to bundle". */
  async storeOffers(storeId: string, q?: string) {
    const offers = await this.prisma.sellerOffer.findMany({
      where: {
        storeId,
        isActive: true,
        ...(q ? { variant: { product: { title: { contains: q } } } } : {}),
      },
      take: 50,
      orderBy: { createdAt: 'desc' },
      include: {
        variant: {
          select: {
            sku: true,
            product: {
              select: {
                title: true,
                images: { orderBy: { sortOrder: 'asc' }, take: 1 },
              },
            },
          },
        },
      },
    });
    return offers.map((o) => ({
      offerId: o.id,
      title: o.variant.product.title,
      sku: o.variant.sku,
      price: decimalToNumber(o.price) ?? 0,
      stock: o.stock,
      imageUrl: o.variant.product.images[0]?.url ?? null,
    }));
  }

  private async ensure(id: string) {
    const b = await this.prisma.bundle.findUnique({ where: { id } });
    if (!b) throw new NotFoundException("To'plam topilmadi");
    return b;
  }
}
