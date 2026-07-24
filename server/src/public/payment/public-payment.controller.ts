import { Controller, Get } from '@nestjs/common';
import { Public } from '../../auth/decorators/public.decorator';

/**
 * Public payment info — the platform card the buyer transfers to when paying by
 * card. Configured via env so it can change without a redeploy of the clients.
 */
@Controller('v1/payment-info')
@Public()
export class PublicPaymentController {
  @Get()
  info() {
    return {
      cardNumber: process.env.PAYMENT_CARD_NUMBER ?? '8600 1234 5678 9012',
      cardHolder: process.env.PAYMENT_CARD_HOLDER ?? 'BeeExpress',
      note:
        process.env.PAYMENT_CARD_NOTE ??
        "To'lovni shu kartaga o'tkazing, so'ng chek (skrinshot) ni yuklang. Buyurtma admin to'lovni tasdiqlagach yig'iladi.",
    };
  }
}
