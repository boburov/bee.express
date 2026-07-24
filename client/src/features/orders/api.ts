import { api } from "@/shared/auth/api";
import type {
  Order,
  OrderQuote,
  OrderStatus,
  Paginated,
  PaymentMethod,
} from "./types";

export interface CheckoutDto {
  addressId: string;
  notes?: string;
  paymentMethod?: PaymentMethod;
  /** Required when paymentMethod is CARD — the uploaded receipt URL. */
  receiptUrl?: string;
  promoCode?: string;
}

export interface PaymentInfo {
  cardNumber: string;
  cardHolder: string;
  note: string;
}

export interface PromoInfo {
  code: string;
  storeId: string;
  storeName: string;
  discountPercent: number;
  maxDiscount: number | null;
}

export const ordersApi = {
  /** Validate a promo code → its store + discount (throws if invalid). */
  validatePromo: async (code: string): Promise<PromoInfo> => {
    const { data } = await api.post<PromoInfo>("/v1/promocodes/validate", { code });
    return data;
  },
  /** The platform card the buyer transfers to for card payments. */
  paymentInfo: async (): Promise<PaymentInfo> => {
    const { data } = await api.get<PaymentInfo>("/v1/payment-info");
    return data;
  },
  /** Upload a payment receipt (image) → returns its public URL. */
  uploadReceipt: async (file: File): Promise<string> => {
    const { data } = await api.postForm<{ url: string }>("/uploads/direct", {
      file,
      purpose: "OTHER",
    });
    return data.url;
  },
  quote: async (addressId: string): Promise<OrderQuote> => {
    const { data } = await api.post<OrderQuote>("/orders/quote", { addressId });
    return data;
  },
  checkout: async (dto: CheckoutDto): Promise<{ orders: Order[] }> => {
    const { data } = await api.post<{ orders: Order[] }>("/orders/checkout", dto);
    return data;
  },
  list: async (
    params: { page?: number; limit?: number; status?: OrderStatus } = {},
  ): Promise<Paginated<Order>> => {
    const { data } = await api.get<Paginated<Order>>("/orders", { params });
    return data;
  },
  get: async (id: string): Promise<Order> => {
    const { data } = await api.get<Order>(`/orders/${id}`);
    return data;
  },
  cancel: async (id: string, reason?: string): Promise<Order> => {
    const { data } = await api.post<Order>(`/orders/${id}/cancel`, { reason });
    return data;
  },
};
