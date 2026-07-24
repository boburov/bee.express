import { Module } from '@nestjs/common';
import { AdminPromocodesController } from './admin-promocodes.controller';
import { AdminPromocodesService } from './admin-promocodes.service';

@Module({
  controllers: [AdminPromocodesController],
  providers: [AdminPromocodesService],
})
export class AdminPromocodesModule {}
