import { IsString } from 'class-validator';

export class AddBundleDto {
  @IsString()
  bundleId!: string;
}
