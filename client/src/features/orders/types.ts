/**
 * Mirrors server/src/orders/order.serializer.ts → `serializeOrder()`.
 */
export type OrderStatus =
  | "PENDING"
  | "ACCEPTED"
  | "PREPARING"
  | "READY"
  | "COURIER_ASSIGNED"
  | "ON_WAY"
  | "DELIVERED"
  | "CANCELLED"
  | "REJECTED";

export interface OrderItem {
  id: string;
  offerId: string | null;
  productTitle: string;
  variantTitle: string | null;
  imageUrl: string | null;
  price: number;
  qty: number;
  subtotal: number;
}

export interface OrderHistoryEntry {
  id: string;
  status: OrderStatus;
  changedBy: string | null;
  note: string | null;
  createdAt: string;
}

export interface OrderAddressSnapshot {
  label: string;
  fullText: string;
  latitude: number;
  longitude: number;
  notes: string | null;
}

export type PaymentMethod = "COD" | "CARD";
export type PaymentStatus = "UNPAID" | "AWAITING_REVIEW" | "VERIFIED" | "REJECTED";

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReceiptUrl: string | null;
  paymentReviewNote: string | null;
  paymentReviewedAt: string | null;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  promoCode: string | null;
  total: number;
  distanceKm: number | null;
  notes: string | null;
  rejectionReason: string | null;
  customerName: string | null;
  customerPhone: string | null;
  addressSnapshot: OrderAddressSnapshot | null;
  store: {
    id: string;
    slug: string;
    name: string;
    logoUrl: string | null;
    phone: string | null;
    address: string | null;
  };
  items: OrderItem[];
  history: OrderHistoryEntry[];
  acceptedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Checkout quote (pre-order deliverability + fee preview) ──────────

export interface OrderQuoteStore {
  storeId: string;
  storeName: string;
  deliverable: boolean;
  reason: string | null;
  distanceKm: number | null;
  radiusKm: number | null;
  deliveryFee: number;
  subtotal: number;
}

export interface OrderQuote {
  deliverable: boolean;
  subtotal: number;
  deliveryTotal: number;
  total: number;
  stores: OrderQuoteStore[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}
