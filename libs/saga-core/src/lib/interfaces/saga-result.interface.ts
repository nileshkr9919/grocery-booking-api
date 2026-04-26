import { SagaStatus } from './saga-state.interface';

/**
 * The result of executing a saga.
 * Contains the saga ID (for future state queries), final data, and status.
 *
 * @template TData The type of data in the saga
 *
 * @example
 * ```typescript
 * const result = await orderSaga.processOrder(orderData);
 * // result = {
 * //   sagaId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
 * //   status: 'COMPLETED',
 * //   data: { orderId: '123', paymentId: 'pay_123', status: 'COMPLETED' }
 * // }
 * ```
 */
export interface ExecuteSagaResult<TData> {
  /**
   * Unique identifier for this saga execution.
   * Store this to query saga state later via getSagaState(sagaId).
   * This is NOT the same as any business entity ID (e.g., orderId).
   */
  sagaId: string;

  /**
   * The final data after all steps completed.
   * If saga failed, this is the data at the point of failure (before compensation).
   */
  data: TData;

  /**
   * The final saga status.
   * - 'COMPLETED': All steps succeeded
   * - 'FAILED': A step failed and compensations ran
   */
  status: SagaStatus;
}
