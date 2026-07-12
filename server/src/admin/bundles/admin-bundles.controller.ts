import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { SuperAdminOnly } from '../../auth/decorators/roles.decorator';
import { AdminBundlesService } from './admin-bundles.service';
import { CreateBundleDto } from './dto/create-bundle.dto';
import { UpdateBundleDto } from './dto/update-bundle.dto';
import { AddBundleItemDto } from './dto/add-bundle-item.dto';

@Controller('admin/bundles')
@SuperAdminOnly()
export class AdminBundlesController {
  constructor(private readonly service: AdminBundlesService) {}

  @Get()
  list(@Query() q: { storeId?: string; q?: string; page?: string; pageSize?: string }) {
    return this.service.list({
      storeId: q.storeId,
      q: q.q,
      page: q.page ? Number(q.page) : undefined,
      pageSize: q.pageSize ? Number(q.pageSize) : undefined,
    });
  }

  /** Offers of a store — the picker for attaching products to a bundle. */
  @Get('store-offers')
  storeOffers(@Query('storeId') storeId: string, @Query('q') q?: string) {
    return this.service.storeOffers(storeId, q);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.service.get(id);
  }

  @Post()
  create(@Body() dto: CreateBundleDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateBundleDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @Post(':id/items')
  addItem(@Param('id') id: string, @Body() dto: AddBundleItemDto) {
    return this.service.addItem(id, dto);
  }

  @Delete(':id/items/:itemId')
  removeItem(@Param('id') id: string, @Param('itemId') itemId: string) {
    return this.service.removeItem(id, itemId);
  }
}
