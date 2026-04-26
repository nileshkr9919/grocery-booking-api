import { Injectable, Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import {
  BaseSaga,
  SagaDefinition,
  ExecuteSagaResult,
  SagaState,
} from '@saga/core';
import {
  MessagePatterns,
  OrderStatus,
  RedisService,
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
    @Inject('INVENTORY_SERVICE')
    private readonly inventoryClient: ClientProxy,
    private readonly redisService: RedisService,
  ) {
    super('PAYMENT_SAGA', { ttlSeconds: 86400 });
  }

  protected async onSaveState(
    state: SagaState<PaymentSagaData>,
    ttl: number,
  ): Promise<void> {
    await this.redisService.set(
      `saga:PAYMENT_SAGA:${state.sagaId}:state`,
      JSON.stringify(state),
      ttl,
    );
  }

  protected async onLoadState(
    sagaId: string,
  ): Promise<SagaState<PaymentSagaData> | null> {
    const raw = await this.redisService.get(
      `saga:PAYMENT_SAGA:${sagaId}:state`,
    );
    return raw ? JSON.parse(raw) : null;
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
            // Stubbed payment provider call — always succeeds for now
            const paymentId = `payment-${sagaData.orderId}-${Date.now()}`;
            return {
              ...sagaData,
              paymentId,
            };
          },
          compensate: async sagaData => {
            this.logger.debug(
              `Releasing inventory for order ${sagaData.orderId} due to payment failure`,
            );
            await firstValueFrom(
              this.inventoryClient.send(MessagePatterns.INVENTORY_RELEASE, {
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
