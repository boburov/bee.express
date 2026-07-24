import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReviewPaymentDto {
  @IsIn(['VERIFIED', 'REJECTED'])
  status!: 'VERIFIED' | 'REJECTED';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
