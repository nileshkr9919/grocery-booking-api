import { Injectable, Inject } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import {
  BaseSaga,
  SagaDefinition,
  ExecuteSagaResult,
  SagaState,
} from '@saga/core';
import {
  OrderStatus,
  SagaRedisStateService,
  IPaymentProvider,
} from '@order-management-api/shared';
import { firstValueFrom, timeout } from 'rxjs';

export interface PaymentSagaData {
  orderId: string;
  userId: string;
  items: Array<{ itemId: string; quantity: number; price: number }>;
  status: OrderStatus;
  paymentId?: string;
}

@Injectable()
export class PaymentSaga extends BaseSaga<PaymentSagaData> {
  constructor(
    private readonly httpService: HttpService,
    private readonly sagaStateService: SagaRedisStateService,
    @Inject('PAYMENT_PROVIDER')
    private readonly paymentProvider: IPaymentProvider,
  ) {
    super('PAYMENT_SAGA', { ttlSeconds: 86400 });
  }

  protected async onSaveState(
    state: SagaState<PaymentSagaData>,
  ): Promise<void> {
    await this.sagaStateService.saveState('PAYMENT_SAGA', state.sagaId, state);
  }

  protected async onLoadState(
    sagaId: string,
  ): Promise<SagaState<PaymentSagaData> | null> {
    return this.sagaStateService.loadState<SagaState<PaymentSagaData>>(
      'PAYMENT_SAGA',
      sagaId,
    );
  }

  async startPaymentSaga(
    data: PaymentSagaData,
    sagaId?: string,
  ): Promise<ExecuteSagaResult<PaymentSagaData>> {
    const definition: SagaDefinition<PaymentSagaData> = {
      steps: [
        {
          name: 'PROCESS_PAYMENT',
          execute: async sagaData => {
            this.logger.debug(`Processing payment for order ${sagaData.orderId}`);
            const amount = sagaData.items.reduce(
              (total, item) => total + item.price * item.quantity,
              0,
            );
            const result = await this.paymentProvider.processPayment(
              sagaData.orderId,
              amount,
              'USD',
            );
            return {
              ...sagaData,
              paymentId: result.paymentId,
            };
          },
          compensate: async sagaData => {
            this.logger.debug(
              `Releasing inventory for order ${sagaData.orderId} due to payment failure`,
            );
            const catalogUrl = process.env.CATALOG_SERVICE_URL || 'http://catalog-service:3002';
            await firstValueFrom(
              this.httpService.post(`${catalogUrl}/internal/inventory/release`, {
                orderId: sagaData.orderId,
                items: sagaData.items,
              }).pipe(timeout(10000)),
            );
          },
        },
        {
          name: 'UPDATE_ORDER_STATUS',
          execute: async sagaData => {
            this.logger.debug(
              `Updating order ${sagaData.orderId} status to COMPLETED`,
            );
            return {
              ...sagaData,
              status: OrderStatus.COMPLETED,
            };
          },
          compensate: async () => {
            // No compensation needed for status update; inventory already released if payment failed
          },
        },
      ],
      data,
    };

    return this.executeSaga(definition, sagaId);
  }

  async getSagaStateById(sagaId: string): Promise<PaymentSagaData | null> {
    const state = await this.getSagaState(sagaId);
    return state?.data ?? null;
  }
}
