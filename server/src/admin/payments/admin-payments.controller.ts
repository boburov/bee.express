import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { SuperAdminOnly } from '../../auth/decorators/roles.decorator';
import { AdminPaymentsService } from './admin-payments.service';
import { ReviewPaymentDto } from './dto/review-payment.dto';

@Controller('admin/payments')
@SuperAdminOnly()
export class AdminPaymentsController {
  constructor(private readonly service: AdminPaymentsService) {}

  @Get()
  list(@Query() q: { status?: string; page?: string; pageSize?: string }) {
    return this.service.list({
      status: q.status,
      page: q.page ? Number(q.page) : undefined,
      pageSize: q.pageSize ? Number(q.pageSize) : undefined,
    });
  }

  @Patch(':id')
  review(@Param('id') id: string, @Body() dto: ReviewPaymentDto) {
    return this.service.review(id, { status: dto.status, note: dto.note });
  }
}
