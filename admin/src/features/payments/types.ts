export type PaymentStatus =
  | "UNPAID"
  | "AWAITING_REVIEW"
  | "VERIFIED"
  | "REJECTED";

export interface PaymentOrder {
  id: string;
  orderNumber: string;
  total: number;
  status: string;
  paymentStatus: PaymentStatus;
  paymentReceiptUrl: string | null;
  paymentReviewNote: string | null;
  paymentReviewedAt: string | null;
  customerName: string | null;
  customerPhone: string | null;
  store: { id: string; name: string };
  createdAt: string;
}

export interface PaymentsMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  awaiting: number;
}

export interface PaymentsResponse {
  data: PaymentOrder[];
  meta: PaymentsMeta;
}
