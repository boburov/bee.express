import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export enum CheckoutPaymentMethod {
  COD = 'COD',
  CARD = 'CARD',
}

export class CheckoutDto {
  @IsString()
  addressId!: string;

  @IsOptional()
  @IsEnum(CheckoutPaymentMethod)
  paymentMethod?: CheckoutPaymentMethod;

  /** Uploaded receipt URL — required when paymentMethod is CARD. */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  receiptUrl?: string;

  /** Promo code — applied to the matching store's order if valid. */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  promoCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
