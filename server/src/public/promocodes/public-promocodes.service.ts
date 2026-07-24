import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { decimalToNumber } from '../../geo/geo';

@Injectable()
export class PublicPromocodesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve a promo code → its store + discount, or throw if unusable. */
  async validate(rawCode: string) {
    const code = (rawCode ?? '').trim().toUpperCase();
    if (!code) throw new BadRequestException('Promokod kiriting');

    const promo = await this.prisma.promoCode.findUnique({
      where: { code },
      include: { store: { select: { id: true, name: true, status: true } } },
    });
    if (!promo || !promo.isActive) {
      throw new NotFoundException('Promokod topilmadi yoki faol emas');
    }
    if (promo.store.status !== 'ACTIVE') {
      throw new BadRequestException("Do'kon hozir faol emas");
    }
    return {
      code: promo.code,
      storeId: promo.storeId,
      storeName: promo.store.name,
      discountPercent: promo.discountPercent,
      maxDiscount: decimalToNumber(promo.maxDiscount),
    };
  }
}
