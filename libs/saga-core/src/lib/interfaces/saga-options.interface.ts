import { SagaState } from './saga-state.interface';
import { ExecuteSagaResult } from './saga-result.interface';

/**
 * Custom logger interface for saga execution.
 * Implement this to integrate with your logging system.
 * See README.md for integration examples with Winston, Pino, or other loggers.
 */
export interface SagaLogger {
  debug(message: string): void;
  log(message: string): void;
  warn(message: string): void;
  error(message: string, stack?: string): void;
}

/**
 * Lifecycle hooks for saga execution.
 * Used for persistence (onSaveState/onLoadState) and observability (all others).
 *
 * Can be provided via constructor options or by extending BaseSaga and overriding methods.
 * Constructor hooks take precedence over protected method overrides.
 *
 * @template TData The type of data flowing through the saga
 * @see README.md for comprehensive hook configuration examples
 */
export interface SagaLifecycleHooks<TData> {
  /**
   * Called when saga state should be persisted.
   * Called: on initialization, after each step, on failure.
   * Default: in-memory Map
   * Required for durability: override to use Redis, PostgreSQL, etc.
   *
   * @param state The complete saga state to persist
   * @param ttlSeconds Time-to-live in seconds for this state
   */
  onSaveState?: (state: SagaState<TData>, ttlSeconds: number) => Promise<void>;

  /**
   * Called when saga state should be loaded.
   * Used to resume sagas or query their state.
   * Default: in-memory Map lookup
   * Required for durability: override to load from Redis, PostgreSQL, etc.
   *
   * @param sagaId The saga ID to load
   * @returns The saga state, or null if not found
   */
  onLoadState?: (sagaId: string) => Promise<SagaState<TData> | null>;

  /**
   * Called before a step executes.
   * Default: no-op
   * Use for logging, metrics, or pre-step validation.
   *
   * @param stepName The name of the step
   * @param data The current saga data
   */
  onBeforeStep?: (stepName: string, data: TData) => Promise<void>;

  /**
   * Called after a step completes successfully.
   * Default: no-op
   * Use for logging, metrics, or side effects.
   *
   * @param stepName The name of the step
   * @param data The saga data after the step
   */
  onAfterStep?: (stepName: string, data: TData) => Promise<void>;

  /**
   * Called when a step fails (throws an error).
   * Called before compensation begins.
   * Default: no-op
   * Use for alerting, logging, or cleanup.
   *
   * @param stepName The name of the step that failed
   * @param error The error thrown by the step
   * @param data The saga data at the point of failure
   */
  onStepFailed?: (stepName: string, error: Error, data: TData) => Promise<void>;

  /**
   * Called before compensating a step (during rollback).
   * Default: no-op
   * Use for logging or metrics.
   *
   * @param stepName The name of the step being compensated
   * @param data The per-step data snapshot for this step
   */
  onBeforeCompensate?: (stepName: string, data: TData) => Promise<void>;

  /**
   * Called after compensating a step completes.
   * Default: no-op
   * Use for logging or metrics.
   *
   * @param stepName The name of the step that was compensated
   * @param data The per-step data snapshot for this step
   */
  onAfterCompensate?: (stepName: string, data: TData) => Promise<void>;

  /**
   * Called when the saga completes successfully.
   * All steps have executed without error.
   * Default: no-op
   *
   * @param result The complete saga result
   */
  onSagaCompleted?: (result: ExecuteSagaResult<TData>) => Promise<void>;

  /**
   * Called when the saga fails after all compensations.
   * Default: no-op
   *
   * @param sagaId The saga ID
   * @param error The error that caused the failure
   */
  onSagaFailed?: (sagaId: string, error: Error) => Promise<void>;
}

/**
 * Configuration options for BaseSaga.
 *
 * @template TData The type of data flowing through the saga
 * @see README.md for option configuration examples
 */
export interface SagaOptions<TData> {
  /**
   * Time-to-live for persisted saga state, in seconds.
   * Default: 86400 (24 hours)
   * Passed to onSaveState hook.
   */
  ttlSeconds?: number;

  /**
   * Custom logger for saga execution.
   * Default: console (debug, log, warn, error)
   */
  logger?: SagaLogger;

  /**
   * Lifecycle hooks for saga execution.
   * Constructor hooks take precedence over protected method overrides.
   */
  hooks?: SagaLifecycleHooks<TData>;
}
