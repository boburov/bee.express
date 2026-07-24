import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { decimalToNumber } from '../../geo/geo';

/**
 * Admin verification of card-transfer payments. Every CARD order carries a
 * buyer-uploaded receipt; the admin views it here and flips the payment to
 * VERIFIED (real) or REJECTED (fake/mismatch).
 */
@Injectable()
export class AdminPaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: { status?: string; page?: number; pageSize?: number }) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 20;

    const validStatus =
      query.status && (Object.values(PaymentStatus) as string[]).includes(query.status)
        ? (query.status as PaymentStatus)
        : undefined;

    const where: Prisma.OrderWhereInput = {
      paymentMethod: 'CARD',
      ...(validStatus ? { paymentStatus: validStatus } : {}),
    };

    const [rows, total, awaiting] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          orderNumber: true,
          total: true,
          status: true,
          paymentStatus: true,
          paymentReceiptUrl: true,
          paymentReviewNote: true,
          paymentReviewedAt: true,
          customerName: true,
          customerPhone: true,
          createdAt: true,
          store: { select: { id: true, name: true } },
        },
      }),
      this.prisma.order.count({ where }),
      this.prisma.order.count({
        where: { paymentMethod: 'CARD', paymentStatus: 'AWAITING_REVIEW' },
      }),
    ]);

    return {
      data: rows.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        total: decimalToNumber(o.total)!,
        status: o.status,
        paymentStatus: o.paymentStatus,
        paymentReceiptUrl: o.paymentReceiptUrl,
        paymentReviewNote: o.paymentReviewNote,
        paymentReviewedAt: o.paymentReviewedAt,
        customerName: o.customerName,
        customerPhone: o.customerPhone ? o.customerPhone.toString() : null,
        store: o.store,
        createdAt: o.createdAt,
      })),
      meta: {
        page,
        limit: pageSize,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
        awaiting,
      },
    };
  }

  async review(orderId: string, dto: { status: 'VERIFIED' | 'REJECTED'; note?: string }) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Buyurtma topilmadi');
    if (order.paymentMethod !== 'CARD') {
      throw new BadRequestException('Bu buyurtma karta orqali to‘lanmagan');
    }
    return this.prisma.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: dto.status as PaymentStatus,
        paymentReviewedAt: new Date(),
        paymentReviewNote: dto.note ?? null,
      },
      select: { id: true, paymentStatus: true, paymentReviewedAt: true },
    });
  }
}
