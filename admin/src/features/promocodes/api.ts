import { api } from "@/shared/auth/api";
import type { Paginated } from "@/features/moderation/types";
import type { PromoCode } from "./types";

export interface PromoListQuery {
  storeId?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export const promosApi = {
  list: async (params: PromoListQuery = {}): Promise<Paginated<PromoCode>> => {
    const { data } = await api.get<Paginated<PromoCode>>("/admin/promocodes", { params });
    return data;
  },
  create: async (body: {
    code: string;
    storeId: string;
    discountPercent: number;
    maxDiscount?: number;
    isActive?: boolean;
  }): Promise<PromoCode> => {
    const { data } = await api.post<PromoCode>("/admin/promocodes", body);
    return data;
  },
  update: async (
    id: string,
    body: Partial<{
      code: string;
      discountPercent: number;
      maxDiscount: number;
      isActive: boolean;
    }>,
  ): Promise<PromoCode> => {
    const { data } = await api.patch<PromoCode>(`/admin/promocodes/${id}`, body);
    return data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/admin/promocodes/${id}`);
  },
};
