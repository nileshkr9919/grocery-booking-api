import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import {
  BaseSaga,
  SagaDefinition,
  ExecuteSagaResult,
  SagaState,
} from '@saga/core';
import {
  OrderSagaData,
  OrderStatus,
  SagaRedisStateService,
} from '@order-management-api/shared';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable()
export class OrderSaga extends BaseSaga<OrderSagaData> {
  constructor(
    private readonly httpService: HttpService,
    private readonly sagaStateService: SagaRedisStateService,
  ) {
    super('ORDER_SAGA', { ttlSeconds: 86400 });
  }

  protected async onSaveState(
    state: SagaState<OrderSagaData>,
  ): Promise<void> {
    await this.sagaStateService.saveState('ORDER_SAGA', state.sagaId, state);
  }

  protected async onLoadState(
    sagaId: string,
  ): Promise<SagaState<OrderSagaData> | null> {
    return this.sagaStateService.loadState<SagaState<OrderSagaData>>(
      'ORDER_SAGA',
      sagaId,
    );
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
            const catalogUrl = process.env.CATALOG_SERVICE_URL || 'http://catalog-service:3002';
            const inventoryResult = await firstValueFrom(
              this.httpService.post(`${catalogUrl}/internal/inventory/reserve`, {
                orderId: sagaData.orderId,
                items: sagaData.items,
              }).pipe(timeout(10000)),
            );

            if (!inventoryResult.data?.success) {
              throw new Error('Inventory reservation failed');
            }

            return {
              ...sagaData,
              status: OrderStatus.AWAITING_PAYMENT,
            };
          },
          compensate: async sagaData => {
            this.logger.debug(
              `Releasing inventory for order ${sagaData.orderId}`,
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
