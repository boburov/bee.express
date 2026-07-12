export interface BundleListItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  store: { id: string; name: string };
  itemCount: number;
  createdAt: string;
}

export interface BundleItemDetail {
  id: string;
  offerId: string;
  qty: number;
  title: string;
  sku: string | null;
  imageUrl: string | null;
  price: number;
  stock: number;
  isActive: boolean;
}

export interface BundleDetail {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  store: { id: string; name: string; slug: string };
  items: BundleItemDetail[];
  totalPrice: number;
}

export interface StoreOffer {
  offerId: string;
  title: string;
  sku: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
}
