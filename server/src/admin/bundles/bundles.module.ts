import { Module } from '@nestjs/common';
import { AdminBundlesController } from './admin-bundles.controller';
import { AdminBundlesService } from './admin-bundles.service';

@Module({
  controllers: [AdminBundlesController],
  providers: [AdminBundlesService],
})
export class AdminBundlesModule {}
