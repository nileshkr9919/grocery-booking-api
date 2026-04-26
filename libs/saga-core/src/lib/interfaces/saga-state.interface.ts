/**
 * Represents the complete state of a saga execution.
 * Persisted at initialization, after each step, and on failure.
 */
export type SagaStatus = 'RUNNING' | 'COMPLETED' | 'FAILED' | 'COMPENSATING';

/**
 * The persisted state of a saga execution.
 * Contains the saga ID, current step, per-step snapshots, and final data.
 *
 * @template TData The type of data flowing through the saga
 *
 * @example
 * ```typescript
 * const state: SagaState<OrderData> = {
 *   sagaId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
 *   sagaName: 'ORDER_SAGA',
 *   currentStepName: 'PROCESS_PAYMENT',
 *   stepSnapshots: {
 *     RESERVE_INVENTORY: { orderId: '123', items: [...], status: 'PENDING' },
 *     PROCESS_PAYMENT: { orderId: '123', items: [...], paymentId: 'pay_123' }
 *   },
 *   data: { orderId: '123', items: [...], paymentId: 'pay_123', status: 'COMPLETED' },
 *   status: 'COMPLETED',
 *   createdAt: 1650000000000,
 *   updatedAt: 1650000010000
 * };
 * ```
 */
export interface SagaState<TData> {
  /**
   * Unique identifier for this saga run.
   * Auto-generated UUID unless provided to executeSaga().
   */
  sagaId: string;

  /**
   * Name of the saga (from BaseSaga constructor).
   * Used in logging and event keys.
   */
  sagaName: string;

  /**
   * Name of the step currently executing, or null if saga hasn't started or finished.
   * Used to resume sagas or identify where execution stopped.
   */
  currentStepName: string | null;

  /**
   * Per-step data snapshots: map of step name → data snapshot.
   * Each step's output is captured here after successful execution.
   * Compensation receives the per-step snapshot, NOT the final data.
   * This ensures compensation has the correct data state.
   */
  stepSnapshots: Record<string, TData>;

  /**
   * The latest data value after all completed steps.
   * Updated after each step succeeds.
   */
  data: TData;

  /**
   * Current saga status.
   * - 'RUNNING': Saga is executing steps
   * - 'COMPLETED': All steps completed successfully
   * - 'FAILED': A step failed and compensations completed
   * - 'COMPENSATING': Currently compensating failed step
   */
  status: SagaStatus;

  /**
   * Error message if status is 'FAILED'.
   * Contains the error message from the step that failed.
   */
  error?: string;

  /**
   * Timestamp when saga was created (milliseconds since epoch).
   */
  createdAt: number;

  /**
   * Timestamp when saga state was last updated (milliseconds since epoch).
   */
  updatedAt: number;
}
