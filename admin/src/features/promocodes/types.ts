export interface PromoCode {
  id: string;
  code: string;
  discountPercent: number;
  maxDiscount: number | null;
  isActive: boolean;
  store: { id: string; name: string };
  createdAt: string;
}
