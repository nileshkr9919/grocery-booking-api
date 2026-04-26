/**
 * @saga/core — Framework-agnostic saga orchestration library
 *
 * Implements the Saga pattern with automatic compensation, lifecycle hooks,
 * and pluggable persistence. Zero external dependencies, works with any framework.
 *
 * @example
 * ```typescript
 * import {
 *   BaseSaga,
 *   SagaDefinition,
 *   ExecuteSagaResult,
 *   SagaState
 * } from '@saga/core';
 *
 * interface OrderData {
 *   orderId: string;
 *   items: { itemId: string; quantity: number }[];
 *   status: 'PENDING' | 'COMPLETED' | 'FAILED';
 *   paymentId?: string;
 * }
 *
 * class OrderSaga extends BaseSaga<OrderData> {
 *   constructor(private redis: RedisClient) {
 *     super('ORDER_SAGA', { ttlSeconds: 86400 });
 *   }
 *
 *   protected async onSaveState(state, ttl) {
 *     await this.redis.set(`saga:${state.sagaId}`, JSON.stringify(state), ttl);
 *   }
 *
 *   protected async onLoadState(sagaId) {
 *     const data = await this.redis.get(`saga:${sagaId}`);
 *     return data ? JSON.parse(data) : null;
 *   }
 *
 *   async processOrder(order: OrderData): Promise<ExecuteSagaResult<OrderData>> {
 *     return this.executeSaga({
 *       steps: [
 *         {
 *           name: 'RESERVE_INVENTORY',
 *           execute: async (data) => {
 *             await inventory.reserve(data.items);
 *             return data;
 *           },
 *           compensate: async (data) => {
 *             await inventory.release(data.items);
 *           }
 *         },
 *         {
 *           name: 'PROCESS_PAYMENT',
 *           execute: async (data) => {
 *             const paymentId = await payment.charge(data);
 *             return { ...data, paymentId, status: 'COMPLETED' };
 *           },
 *           compensate: async (data) => {
 *             if (data.paymentId) {
 *               await payment.refund(data.paymentId);
 *             }
 *           }
 *         }
 *       ],
 *       data: order
 *     });
 *   }
 * }
 *
 * // Usage
 * const saga = new OrderSaga(redis);
 * const result = await saga.processOrder(orderData);
 * console.log(result.sagaId);   // UUID for state queries
 * console.log(result.status);   // 'COMPLETED' or 'FAILED'
 * console.log(result.data);     // Final order data with paymentId
 * ```
 *
 * @packageDocumentation
 */

export type { SagaStep } from './lib/interfaces/saga-step.interface';
export type { SagaState, SagaStatus } from './lib/interfaces/saga-state.interface';
export type { SagaDefinition } from './lib/interfaces/saga-definition.interface';
export type { ExecuteSagaResult } from './lib/interfaces/saga-result.interface';
export type {
  SagaOptions,
  SagaLogger,
  SagaLifecycleHooks,
} from './lib/interfaces/saga-options.interface';
export { BaseSaga } from './lib/base-saga';
