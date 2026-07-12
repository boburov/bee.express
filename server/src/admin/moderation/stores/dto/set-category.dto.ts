import { IsOptional, IsString, ValidateIf } from 'class-validator';

export class SetStoreCategoryDto {
  // Pass a category id to assign, or null to clear.
  @ValidateIf((o) => o.categoryId !== null)
  @IsOptional()
  @IsString()
  categoryId!: string | null;
}
