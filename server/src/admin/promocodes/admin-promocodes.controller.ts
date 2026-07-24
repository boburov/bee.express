import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { SuperAdminOnly } from '../../auth/decorators/roles.decorator';
import { AdminPromocodesService } from './admin-promocodes.service';
import { CreatePromoDto } from './dto/create-promo.dto';
import { UpdatePromoDto } from './dto/update-promo.dto';

@Controller('admin/promocodes')
@SuperAdminOnly()
export class AdminPromocodesController {
  constructor(private readonly service: AdminPromocodesService) {}

  @Get()
  list(@Query() q: { storeId?: string; q?: string; page?: string; pageSize?: string }) {
    return this.service.list({
      storeId: q.storeId,
      q: q.q,
      page: q.page ? Number(q.page) : undefined,
      pageSize: q.pageSize ? Number(q.pageSize) : undefined,
    });
  }

  @Post()
  create(@Body() dto: CreatePromoDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePromoDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
