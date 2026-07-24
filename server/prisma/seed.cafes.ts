/**
 * Demo cafes seeder — 3 realistic fast-food cafes filled with categories,
 * products (real Unsplash fast-food photos), offers, bundles and promo codes.
 *
 *   npm run db:seed:cafes         # create (idempotent — clears its own data first)
 *   npm run db:seed:cafes:clear   # delete only these cafes' data
 *
 * Everything is prefixed `cafes-` (slugs) / phones 712000001-3 so real data and
 * the generic `db:seed:demo` set are untouched. Run `npm run db:seed` once first
 * so the system roles exist.
 */
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });

const PFX = "cafes";
const OWNER_PHONES = [712000001n, 712000002n, 712000003n];

/** Unsplash direct URL (verified reachable). */
const U = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=800&q=80&auto=format&fit=crop`;

const IMG = {
  cheeseburger: U("1550547660-d9450f859349"),
  burgerDouble: U("1568901346375-23c9450c58cd"),
  chickenBurger: U("1610440042657-612c34d95e9f"),
  burgerClassic: U("1571091718767-18b5b1457add"),
  lavashBig: U("1633321088355-d0f81134ca3b"),
  lavashChicken: U("1529006557810-274b9b2fc783"),
  lavashCheese: U("1606755962773-d324e0a13086"),
  pizzaMarg: U("1513104890138-7c749659a591"),
  pizzaPep: U("1565299624946-b28f40a0ae38"),
  pizza4: U("1594007654729-407eedc4be65"),
  cola: U("1554866585-cd94860890b7"),
  milkshake: U("1572490122747-3968b75cc699"),
  latte: U("1509042239860-f550ce710b93"),
  tea: U("1558138838-76294be30005"),
  fanta: U("1629203851122-3726ecdf080e"),
  cake: U("1578985545062-69928b1d9587"),
  cheesecake: U("1565958011703-44f9829ba187"),
  donut: U("1551024601-bec78aea704b"),
  fries: U("1573080496219-bb080dd4f877"),
  friedChicken: U("1562967914-608f82629710"),
  salad: U("1490645935967-10de6ba17061"),
  bannerA: U("1554118811-1e0d58224f24"),
  bannerB: U("1517248135467-4c7edcad34c4"),
  bannerC: U("1541167760496-1628856ab772"),
  logoCoffee: U("1461023058943-07fcbe16d735"),
};

// ─── Categories (parent "Fast food" + children) ───────────────────────
type CatKey = "burger" | "lavash" | "pizza" | "snacks" | "drinks" | "dessert";
const CHILD_CATS: { key: CatKey; name: string }[] = [
  { key: "burger", name: "Burgerlar" },
  { key: "lavash", name: "Lavash" },
  { key: "pizza", name: "Pitsa" },
  { key: "snacks", name: "Snaklar" },
  { key: "drinks", name: "Ichimliklar" },
  { key: "dessert", name: "Desertlar" },
];

// ─── Cafes ────────────────────────────────────────────────────────────
const CAFES = [
  {
    key: "ara", name: "Ara kafe", phone: 712000001n, priceMul: 1.0,
    banner: IMG.bannerA, logo: IMG.logoCoffee, rank: 1,
    address: "Toshkent, Mirobod tumani, Amir Temur ko'chasi 12",
    lat: 41.3111, lng: 69.2797,
    desc: "Zamonaviy fast-food kafe — burger, lavash va yangi kofe.",
  },
  {
    key: "chinor", name: "Chinor kafe", phone: 712000002n, priceMul: 0.95,
    banner: IMG.bannerB, logo: IMG.pizzaMarg, rank: 2,
    address: "Toshkent, Yunusobod tumani, Bog'ishamol ko'chasi 45",
    lat: 41.3275, lng: 69.2817,
    desc: "Oilaviy kafe — mazali pitsa va milliy fast-food.",
  },
  {
    key: "rosh", name: "Rosh kafe", phone: 712000003n, priceMul: 1.08,
    banner: IMG.bannerC, logo: IMG.burgerClassic, rank: 3,
    address: "Toshkent, Chilonzor tumani, Bunyodkor shoh ko'chasi 8",
    lat: 41.2995, lng: 69.2401,
    desc: "Premium burger va qovurilgan tovuq — tez va issiq.",
  },
] as const;
type CafeKey = (typeof CAFES)[number]["key"];

// ─── Products (master) ────────────────────────────────────────────────
interface P {
  key: string; title: string; cat: CatKey; img: string; price: number; desc: string;
  /** Restrict to specific cafes (signature items). Default: all cafes. */
  only?: CafeKey[];
}
const PRODUCTS: P[] = [
  // Burgers
  { key: "cheeseburger", title: "Cheeseburger", cat: "burger", img: IMG.cheeseburger, price: 32000, desc: "Mol go'shti kotleti, cheddar pishloq, tuzlangan bodring va maxsus sous." },
  { key: "double-burger", title: "Double Burger", cat: "burger", img: IMG.burgerDouble, price: 46000, desc: "Ikki qavat mol kotleti, ikki bo'lak pishloq, pomidor va salat." },
  { key: "chicken-burger", title: "Tovuqli Burger", cat: "burger", img: IMG.chickenBurger, price: 34000, desc: "Xrustkali tovuq filesi, salat va sarimsoqli sous." },
  { key: "classic-burger", title: "Klassik Burger", cat: "burger", img: IMG.burgerClassic, price: 30000, desc: "Klassik ta'm — mol kotleti, pomidor, piyoz." },
  // Lavash
  { key: "lavash-big", title: "Katta Lavash", cat: "lavash", img: IMG.lavashBig, price: 30000, desc: "To'ldirilgan katta lavash — go'sht, fri va sous." },
  { key: "lavash-chicken", title: "Tovuqli Lavash", cat: "lavash", img: IMG.lavashChicken, price: 32000, desc: "Marinadlangan tovuq, yangi sabzavot va oq sous." },
  { key: "lavash-cheese", title: "Pishloqli Lavash", cat: "lavash", img: IMG.lavashCheese, price: 34000, desc: "Ikki xil pishloq bilan, issiqqina." },
  // Pizza
  { key: "pizza-margarita", title: "Margarita (30 sm)", cat: "pizza", img: IMG.pizzaMarg, price: 65000, desc: "Klassik — mozzarella, pomidor sousi, rayhon." },
  { key: "pizza-pepperoni", title: "Pepperoni (30 sm)", cat: "pizza", img: IMG.pizzaPep, price: 78000, desc: "Achchiqroq pepperoni kolbasa va mozzarella." },
  { key: "pizza-4cheese", title: "4 Pishloq (30 sm)", cat: "pizza", img: IMG.pizza4, price: 82000, desc: "To'rt xil pishloq uyg'unligi." },
  // Snacks
  { key: "fries", title: "Fri kartoshka", cat: "snacks", img: IMG.fries, price: 16000, desc: "Xrustkali oltinrang kartoshka fri." },
  { key: "fried-chicken", title: "Qovurilgan tovuq", cat: "snacks", img: IMG.friedChicken, price: 28000, desc: "Ziravorli xrustkali tovuq — 3 bo'lak." },
  { key: "caesar", title: "Sezar salat", cat: "snacks", img: IMG.salad, price: 24000, desc: "Tovuq, kruton, parmezan va Sezar sousi." },
  // Drinks
  { key: "cola", title: "Coca-Cola 0.5L", cat: "drinks", img: IMG.cola, price: 12000, desc: "Muzdek gazli ichimlik." },
  { key: "fanta", title: "Fanta 0.5L", cat: "drinks", img: IMG.fanta, price: 12000, desc: "Apelsin ta'mli gazli ichimlik." },
  { key: "milkshake", title: "Milkshake", cat: "drinks", img: IMG.milkshake, price: 22000, desc: "Qaymoqli shokoladli kokteyl." },
  { key: "latte", title: "Latte", cat: "drinks", img: IMG.latte, price: 18000, desc: "Yangi qovurilgan donlardan latte." },
  { key: "tea", title: "Choy", cat: "drinks", img: IMG.tea, price: 6000, desc: "Ko'k yoki qora choy." },
  // Dessert
  { key: "choco-cake", title: "Shokoladli tort", cat: "dessert", img: IMG.cake, price: 24000, desc: "Namli shokoladli tort bo'lagi." },
  { key: "cheesecake", title: "Cheesecake", cat: "dessert", img: IMG.cheesecake, price: 26000, desc: "Nyu-York uslubidagi cheesecake." },
  { key: "donut", title: "Donut", cat: "dessert", img: IMG.donut, price: 14000, desc: "Shirinlik bilan qoplangan donut." },
  // Signature (per-cafe)
  { key: "ara-special", title: "Ara Special Burger", cat: "burger", img: IMG.burgerDouble, price: 52000, desc: "Kafening firma burgeri — uch qavat, maxsus sous.", only: ["ara"] },
  { key: "chinor-family", title: "Chinor Family Pizza (40 sm)", cat: "pizza", img: IMG.pizza4, price: 115000, desc: "Katta oilaviy pitsa — hamma uchun.", only: ["chinor"] },
  { key: "rosh-chicken-set", title: "Rosh Tovuqli Set", cat: "snacks", img: IMG.friedChicken, price: 46000, desc: "Qovurilgan tovuq + fri + sous.", only: ["rosh"] },
];

// ─── Bundles (per cafe) ───────────────────────────────────────────────
const BUNDLES: { cafe: CafeKey; name: string; desc: string; items: [string, number][] }[] = [
  { cafe: "ara", name: "Ara Combo", desc: "Cheeseburger + fri + Coca-Cola", items: [["cheeseburger", 1], ["fries", 1], ["cola", 1]] },
  { cafe: "chinor", name: "Oilaviy Pitsa Set", desc: "Pepperoni + 4 pishloq + 2 Coca-Cola", items: [["pizza-pepperoni", 1], ["pizza-4cheese", 1], ["cola", 2]] },
  { cafe: "rosh", name: "Rosh Tovuqli Combo", desc: "Qovurilgan tovuq + fri + Fanta", items: [["fried-chicken", 1], ["fries", 1], ["fanta", 1]] },
];

// ─── Promo codes (per cafe) ───────────────────────────────────────────
const PROMOS: { cafe: CafeKey; code: string; percent: number; max: number | null }[] = [
  { cafe: "ara", code: "ARA20", percent: 20, max: 20000 },
  { cafe: "chinor", code: "CHINOR15", percent: 15, max: 15000 },
  { cafe: "rosh", code: "ROSH10", percent: 10, max: null },
];

function priceFor(base: number, mul: number): number {
  return Math.round((base * mul) / 500) * 500;
}

async function clear() {
  console.log("[cafes] Clearing previous cafes data…");
  await prisma.order.deleteMany({ where: { store: { slug: { startsWith: `${PFX}-` } } } });
  await prisma.cartItem.deleteMany({
    where: { offer: { variant: { product: { slug: { startsWith: `${PFX}-` } } } } },
  });
  await prisma.bundle.deleteMany({ where: { store: { slug: { startsWith: `${PFX}-` } } } });
  await prisma.promoCode.deleteMany({ where: { store: { slug: { startsWith: `${PFX}-` } } } });
  await prisma.sellerOffer.deleteMany({
    where: {
      OR: [
        { store: { slug: { startsWith: `${PFX}-` } } },
        { variant: { product: { slug: { startsWith: `${PFX}-` } } } },
      ],
    },
  });
  await prisma.productVariant.deleteMany({ where: { product: { slug: { startsWith: `${PFX}-` } } } });
  await prisma.productImage.deleteMany({ where: { product: { slug: { startsWith: `${PFX}-` } } } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: `${PFX}-` } } });
  await prisma.store.deleteMany({ where: { slug: { startsWith: `${PFX}-` } } });
  await prisma.category.deleteMany({ where: { slug: { startsWith: `${PFX}-` }, parentId: { not: null } } });
  await prisma.category.deleteMany({ where: { slug: { startsWith: `${PFX}-` } } });
  await prisma.user.deleteMany({ where: { phone: { in: OWNER_PHONES } } });
  console.log("[cafes] Cleared.");
}

async function main() {
  if ((process.argv[2] ?? "seed") === "clear") {
    await clear();
    return;
  }

  const sellerRole = await prisma.role.findUnique({ where: { slug: "seller" } });
  if (!sellerRole) throw new Error("Run `npm run db:seed` first (seller role missing).");

  await clear();

  // Owners
  console.log("[cafes] Creating owners…");
  const owners: Record<CafeKey, string> = {} as Record<CafeKey, string>;
  for (const c of CAFES) {
    const u = await prisma.user.create({
      data: { phone: c.phone, firstName: c.name, lastName: "Egasi", roleId: sellerRole.id },
    });
    owners[c.key] = u.id;
  }

  // Categories — parent "Fast food" + children
  console.log("[cafes] Creating categories…");
  const parent = await prisma.category.create({
    data: {
      slug: `${PFX}-fastfood`, name: "Fast food", nameRu: "Фастфуд", type: "FOOD",
      isActive: true, sortOrder: 1, deliveryRadiusKm: 15, deliveryBaseFee: 8000,
      deliveryPerKmFee: 2000, deliveryEtaMinMinutes: 25, deliveryEtaMaxMinutes: 45,
    },
  });
  const catIds: Record<CatKey, string> = {} as Record<CatKey, string>;
  for (let i = 0; i < CHILD_CATS.length; i++) {
    const cc = CHILD_CATS[i];
    const cat = await prisma.category.create({
      data: {
        slug: `${PFX}-${cc.key}`, name: cc.name, nameRu: cc.name, type: "FOOD",
        parentId: parent.id, isActive: true, sortOrder: i + 1,
        deliveryRadiusKm: 15, deliveryBaseFee: 8000, deliveryPerKmFee: 2000,
        deliveryEtaMinMinutes: 25, deliveryEtaMaxMinutes: 45,
      },
    });
    catIds[cc.key] = cat.id;
  }

  // Stores
  console.log("[cafes] Creating cafes…");
  const stores: Record<CafeKey, string> = {} as Record<CafeKey, string>;
  for (const c of CAFES) {
    const store = await prisma.store.create({
      data: {
        ownerId: owners[c.key], slug: `${PFX}-${c.key}`, name: c.name, description: c.desc,
        status: "ACTIVE", isOpen: true, openingHours: undefined,
        categoryId: parent.id,
        logoUrl: c.logo, bannerUrl: c.banner,
        phone: "+998 71 200 00 0" + c.key.length, address: c.address,
        latitude: c.lat, longitude: c.lng,
        deliveryRadiusKm: 15, deliveryBaseFee: 8000, deliveryPerKmFee: 2000,
        deliveryEtaMinutes: 30, minOrderAmount: 20000,
        isFeatured: true, featuredRank: c.rank, approvedAt: new Date(),
      },
    });
    stores[c.key] = store.id;
  }

  // Products (master) + default variant + image
  console.log("[cafes] Creating products…");
  const variantByProduct: Record<string, string> = {};
  for (let i = 0; i < PRODUCTS.length; i++) {
    const p = PRODUCTS[i];
    const creatorCafe: CafeKey = p.only?.[0] ?? "ara";
    const product = await prisma.product.create({
      data: {
        slug: `${PFX}-${p.key}`, title: p.title, description: p.desc,
        categoryId: catIds[p.cat], status: "ACTIVE", createdById: owners[creatorCafe],
        publishedAt: new Date(),
        images: { create: [{ url: p.img, alt: p.title, sortOrder: 0 }] },
      },
    });
    const variant = await prisma.productVariant.create({
      data: { productId: product.id, sku: `${PFX.toUpperCase()}-${p.key.toUpperCase()}`, isDefault: true },
    });
    variantByProduct[p.key] = variant.id;
  }

  // Offers per cafe (+ remember offerId by cafe/product for bundles)
  console.log("[cafes] Creating offers…");
  const offerBy: Record<CafeKey, Record<string, string>> = { ara: {}, chinor: {}, rosh: {} };
  let offerCount = 0;
  for (const c of CAFES) {
    for (const p of PRODUCTS) {
      if (p.only && !p.only.includes(c.key)) continue;
      const price = priceFor(p.price, c.priceMul);
      const stock = 20 + Math.floor(Math.random() * 60);
      const offer = await prisma.sellerOffer.create({
        data: { storeId: stores[c.key], variantId: variantByProduct[p.key], price, stock, isActive: true },
      });
      offerBy[c.key][p.key] = offer.id;
      offerCount++;
    }
  }

  // Bundles
  console.log("[cafes] Creating bundles…");
  for (let i = 0; i < BUNDLES.length; i++) {
    const b = BUNDLES[i];
    const items = b.items
      .filter(([k]) => offerBy[b.cafe][k])
      .map(([k, qty]) => ({ offerId: offerBy[b.cafe][k], qty }));
    if (items.length === 0) continue;
    await prisma.bundle.create({
      data: {
        storeId: stores[b.cafe], name: b.name, description: b.desc, isActive: true,
        sortOrder: i, items: { create: items },
      },
    });
  }

  // Promo codes
  console.log("[cafes] Creating promo codes…");
  for (const pr of PROMOS) {
    await prisma.promoCode.create({
      data: {
        code: pr.code, storeId: stores[pr.cafe], discountPercent: pr.percent,
        maxDiscount: pr.max ?? undefined, isActive: true,
      },
    });
  }

  console.log("\n[cafes] ✅ Done.");
  console.log(`  3 kafe: Ara / Chinor / Rosh · ${PRODUCTS.length} mahsulot · ${offerCount} offer`);
  console.log(`  ${BUNDLES.length} to'plam · ${PROMOS.length} promokod (ARA20, CHINOR15, ROSH10)`);
  console.log("  Bosh sahifada: TOP slider + Restoranlar + 'Fast food' kategoriyasi.\n");
}

main()
  .catch((err) => { console.error(err); process.exit(1); })
  .finally(() => prisma.$disconnect());
