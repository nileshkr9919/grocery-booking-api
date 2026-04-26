import { Injectable } from '@nestjs/common';
import { IPaymentProvider } from './payment-provider.interface';

@Injectable()
export class StubPaymentProvider implements IPaymentProvider {
  async processPayment(
    orderId: string,
    _amount: number,
    _currency: string,
  ): Promise<{ paymentId: string }> {
    return { paymentId: `payment-${orderId}-${Date.now()}` };
  }
}
