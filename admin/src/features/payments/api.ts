import { api } from "@/shared/auth/api";
import type { PaymentOrder, PaymentsResponse, PaymentStatus } from "./types";

export interface PaymentsQuery {
  status?: PaymentStatus;
  page?: number;
  pageSize?: number;
}

export const paymentsApi = {
  list: async (params: PaymentsQuery = {}): Promise<PaymentsResponse> => {
    const { data } = await api.get<PaymentsResponse>("/admin/payments", { params });
    return data;
  },
  review: async (
    id: string,
    body: { status: "VERIFIED" | "REJECTED"; note?: string },
  ): Promise<PaymentOrder> => {
    const { data } = await api.patch<PaymentOrder>(`/admin/payments/${id}`, body);
    return data;
  },
};
