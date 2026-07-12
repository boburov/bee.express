import { api } from "@/shared/auth/api";
import type { Paginated } from "@/features/moderation/types";
import type { BundleDetail, BundleListItem, StoreOffer } from "./types";

export interface BundleListQuery {
  storeId?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export const bundlesApi = {
  list: async (params: BundleListQuery = {}): Promise<Paginated<BundleListItem>> => {
    const { data } = await api.get<Paginated<BundleListItem>>("/admin/bundles", { params });
    return data;
  },
  get: async (id: string): Promise<BundleDetail> => {
    const { data } = await api.get<BundleDetail>(`/admin/bundles/${id}`);
    return data;
  },
  create: async (body: {
    storeId: string;
    name: string;
    description?: string;
    imageUrl?: string;
    sortOrder?: number;
  }): Promise<BundleDetail> => {
    const { data } = await api.post<BundleDetail>("/admin/bundles", body);
    return data;
  },
  update: async (
    id: string,
    body: Partial<{
      name: string;
      description: string;
      imageUrl: string;
      isActive: boolean;
      sortOrder: number;
    }>,
  ): Promise<BundleDetail> => {
    const { data } = await api.patch<BundleDetail>(`/admin/bundles/${id}`, body);
    return data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/admin/bundles/${id}`);
  },
  addItem: async (id: string, body: { offerId: string; qty?: number }): Promise<BundleDetail> => {
    const { data } = await api.post<BundleDetail>(`/admin/bundles/${id}/items`, body);
    return data;
  },
  removeItem: async (id: string, itemId: string): Promise<BundleDetail> => {
    const { data } = await api.delete<BundleDetail>(`/admin/bundles/${id}/items/${itemId}`);
    return data;
  },
  storeOffers: async (storeId: string, q?: string): Promise<StoreOffer[]> => {
    const { data } = await api.get<StoreOffer[]>("/admin/bundles/store-offers", {
      params: { storeId, q },
    });
    return data;
  },
};
