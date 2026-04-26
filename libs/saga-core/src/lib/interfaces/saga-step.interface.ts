/**
 * Represents a single step in a saga workflow.
 * Each step has a stable name, execution logic, and compensation logic.
 *
 * @template TData The type of data flowing through the saga
 *
 * @example
 * ```typescript
 * const reserveInventoryStep: SagaStep<OrderData> = {
 *   name: 'RESERVE_INVENTORY',
 *   execute: async (order) => {
 *     await inventory.reserve(order.items);
 *     return order;
 *   },
 *   compensate: async (order) => {
 *     await inventory.release(order.items);
 *   }
 * };
 * ```
 */
export interface SagaStep<TData> {
  /**
   * Stable, unique identifier for this step.
   * Used in saga state and event logs.
   * Should not change when steps are reordered.
   */
  name: string;

  /**
   * Execute the step. Receives the current saga data,
   * performs work, and returns the (possibly modified) data.
   * Throws an error to trigger compensation.
   *
   * @param data Current saga data
   * @returns Modified saga data
   * @throws Error to trigger compensation chain
   */
  execute: (data: TData) => Promise<TData>;

  /**
   * Compensate (undo) this step if a later step fails.
   * Receives the per-step data snapshot (what this step produced).
   * Should be idempotent — may be called multiple times in retry scenarios.
   *
   * @param data The data snapshot from when this step succeeded
   * @throws Errors are logged but don't stop compensation chain
   */
  compensate: (data: TData) => Promise<void>;
}
