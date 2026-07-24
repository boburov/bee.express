import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from '../../auth/decorators/public.decorator';
import { PublicPromocodesService } from './public-promocodes.service';

@Controller('v1/promocodes')
@Public()
export class PublicPromocodesController {
  constructor(private readonly promocodes: PublicPromocodesService) {}

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  validate(@Body('code') code: string) {
    return this.promocodes.validate(code);
  }
}
