import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { decimalToNumber } from '../../geo/geo';
import { CreatePromoDto } from './dto/create-promo.dto';
import { UpdatePromoDto } from './dto/update-promo.dto';

/** Admin CRUD for per-store promo codes (N% off, optional cap). */
@Injectable()
export class AdminPromocodesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: { storeId?: string; q?: string; page?: number; pageSize?: number }) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 20;
    const where: Prisma.PromoCodeWhereInput = {
      ...(query.storeId ? { storeId: query.storeId } : {}),
      ...(query.q ? { code: { contains: query.q.toUpperCase() } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.promoCode.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { store: { select: { id: true, name: true } } },
      }),
      this.prisma.promoCode.count({ where }),
    ]);
    return {
      data: rows.map((p) => this.serialize(p)),
      meta: {
        page,
        limit: pageSize,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
      },
    };
  }

  async create(dto: CreatePromoDto) {
    const code = dto.code.trim().toUpperCase();
    if (!code) throw new BadRequestException('Promokod nomini kiriting');
    const store = await this.prisma.store.findUnique({ where: { id: dto.storeId } });
    if (!store) throw new NotFoundException("Do'kon topilmadi");
    if (store.status !== 'ACTIVE') {
      throw new BadRequestException("Faqat ACTIVE do'kon uchun promokod yaratish mumkin");
    }
    const existing = await this.prisma.promoCode.findUnique({ where: { code } });
    if (existing) throw new BadRequestException('Bunday promokod allaqachon mavjud');

    const p = await this.prisma.promoCode.create({
      data: {
        code,
        storeId: dto.storeId,
        discountPercent: dto.discountPercent,
        maxDiscount: dto.maxDiscount ?? null,
        isActive: dto.isActive ?? true,
      },
      include: { store: { select: { id: true, name: true } } },
    });
    return this.serialize(p);
  }

  async update(id: string, dto: UpdatePromoDto) {
    await this.ensure(id);
    const data: Prisma.PromoCodeUpdateInput = {};
    if (dto.code !== undefined) {
      const code = dto.code.trim().toUpperCase();
      const clash = await this.prisma.promoCode.findUnique({ where: { code } });
      if (clash && clash.id !== id) {
        throw new BadRequestException('Bunday promokod allaqachon mavjud');
      }
      data.code = code;
    }
    if (dto.discountPercent !== undefined) data.discountPercent = dto.discountPercent;
    if (dto.maxDiscount !== undefined) data.maxDiscount = dto.maxDiscount;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    const p = await this.prisma.promoCode.update({
      where: { id },
      data,
      include: { store: { select: { id: true, name: true } } },
    });
    return this.serialize(p);
  }

  async remove(id: string) {
    await this.ensure(id);
    await this.prisma.promoCode.delete({ where: { id } });
    return { ok: true };
  }

  private async ensure(id: string) {
    const p = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('Promokod topilmadi');
    return p;
  }

  private serialize(p: {
    id: string;
    code: string;
    discountPercent: number;
    maxDiscount: Prisma.Decimal | null;
    isActive: boolean;
    createdAt: Date;
    store: { id: string; name: string };
  }) {
    return {
      id: p.id,
      code: p.code,
      discountPercent: p.discountPercent,
      maxDiscount: decimalToNumber(p.maxDiscount),
      isActive: p.isActive,
      store: p.store,
      createdAt: p.createdAt,
    };
  }
}
