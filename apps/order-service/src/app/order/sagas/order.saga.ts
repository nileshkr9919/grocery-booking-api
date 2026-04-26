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
  OrderSagaData,
  OrderStatus,
  RedisService,
} from '@order-management-api/shared';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable()
export class OrderSaga extends BaseSaga<OrderSagaData> {
  constructor(
    @Inject('INVENTORY_SERVICE')
    private readonly inventoryClient: ClientProxy,
    private readonly redisService: RedisService,
  ) {
    super('ORDER_SAGA', { ttlSeconds: 86400 });
  }

  protected async onSaveState(
    state: SagaState<OrderSagaData>,
    ttl: number,
  ): Promise<void> {
    await this.redisService.set(
      `saga:ORDER_SAGA:${state.sagaId}:state`,
      JSON.stringify(state),
      ttl,
    );
  }

  protected async onLoadState(
    sagaId: string,
  ): Promise<SagaState<OrderSagaData> | null> {
    const raw = await this.redisService.get(
      `saga:ORDER_SAGA:${sagaId}:state`,
    );
    return raw ? JSON.parse(raw) : null;
  }

  async startOrderSaga(
    data: OrderSagaData,
    sagaId?: string,
  ): Promise<ExecuteSagaResult<OrderSagaData>> {
    const definition: SagaDefinition<OrderSagaData> = {
      steps: [
        {
          name: 'RESERVE_INVENTORY',
          execute: async sagaData => {
            this.logger.debug(
              `Reserving inventory for order ${sagaData.orderId}`,
            );
            const inventoryResult = await firstValueFrom(
              this.inventoryClient.send(MessagePatterns.INVENTORY_RESERVE, {
                orderId: sagaData.orderId,
                items: sagaData.items,
              }).pipe(timeout(10000)),
            );

            if (!inventoryResult) {
              throw new Error('Inventory reservation failed');
            }

            return sagaData;
          },
          compensate: async sagaData => {
            this.logger.debug(
              `Releasing inventory for order ${sagaData.orderId}`,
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
          name: 'PROCESS_PAYMENT',
          execute: async sagaData => {
            this.logger.debug(
              `Processing payment for order ${sagaData.orderId}`,
            );
            const dummyPaymentResult = {
              success: true,
              paymentId: `dummy-payment-${sagaData.orderId}`,
            };

            return {
              ...sagaData,
              paymentId: dummyPaymentResult.paymentId,
              status: OrderStatus.COMPLETED,
            };
          },
          compensate: async sagaData => {
            this.logger.debug(
              `Releasing inventory due to payment failure for order ${sagaData.orderId}`,
            );
            await firstValueFrom(
              this.inventoryClient.send(MessagePatterns.INVENTORY_RELEASE, {
                orderId: sagaData.orderId,
                items: sagaData.items,
              }).pipe(timeout(10000)),
            );
          },
        },
      ],
      data,
    };

    return this.executeSaga(definition, sagaId);
  }

  async getSagaStateById(sagaId: string): Promise<OrderSagaData | null> {
    const state = await this.getSagaState(sagaId);
    return state?.data ?? null;
  }
}
