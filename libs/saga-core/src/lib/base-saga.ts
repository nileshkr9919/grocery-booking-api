import { v4 as uuidv4 } from 'uuid';
import { SagaDefinition } from './interfaces/saga-definition.interface';
import { SagaState } from './interfaces/saga-state.interface';
import { ExecuteSagaResult } from './interfaces/saga-result.interface';
import { SagaStep } from './interfaces/saga-step.interface';
import { SagaOptions, SagaLogger, SagaLifecycleHooks } from './interfaces/saga-options.interface';

const DEFAULT_TTL_SECONDS = 86400;

/**
 * Abstract base class for saga orchestration.
 *
 * Implements the Saga pattern with automatic compensation, lifecycle hooks,
 * and pluggable persistence. Framework-agnostic and zero-dependency.
 *
 * **Usage:**
 * 1. Extend BaseSaga with your data type
 * 2. Override onSaveState/onLoadState for persistence
 * 3. Call executeSaga() with your saga definition
 *
 * **Lifecycle:**
 * 1. executeSaga() called with definition
 * 2. Initial state saved via onSaveState()
 * 3. For each step:
 *    - onBeforeStep() called
 *    - step.execute() runs
 *    - Result captured in stepSnapshots[step.name]
 *    - onAfterStep() called
 * 4. On failure:
 *    - onStepFailed() called
 *    - Steps compensated in reverse (using per-step snapshots)
 *    - onSagaFailed() called
 * 5. On success:
 *    - onSagaCompleted() called
 *
 * @template TData The type of data flowing through the saga
 * @see README.md for detailed usage examples
 */
export abstract class BaseSaga<TData> {
  protected readonly logger: SagaLogger;
  private readonly ttlSeconds: number;
  private readonly hookOptions: SagaLifecycleHooks<TData>;
  private readonly memoryStore = new Map<string, SagaState<TData>>();

  /**
   * Initialize a saga with a name and optional configuration.
   *
   * @param sagaName Unique name for this saga (used in logging and event keys)
   * @param options Configuration: ttlSeconds, logger, lifecycle hooks
   */
  protected constructor(
    protected readonly sagaName: string,
    options: SagaOptions<TData> = {},
  ) {
    this.ttlSeconds = options.ttlSeconds ?? DEFAULT_TTL_SECONDS;
    this.hookOptions = options.hooks ?? {};
    this.logger = options.logger ?? {
      debug: (m) => console.debug(`[${this.sagaName}] ${m}`),
      log: (m) => console.log(`[${this.sagaName}] ${m}`),
      warn: (m) => console.warn(`[${this.sagaName}] ${m}`),
      error: (m, s) => console.error(`[${this.sagaName}] ${m}`, s),
    };
  }

  /**
   * Execute a saga with the given definition.
   *
   * Orchestrates step execution with automatic compensation on failure.
   * Steps are executed in order; on any step failure, previously completed steps
   * are compensated in reverse order using per-step data snapshots.
   *
   * **Step Execution:**
   * 1. onBeforeStep() called
   * 2. step.execute(data) runs
   * 3. Result captured in stepSnapshots[step.name]
   * 4. onAfterStep() called
   *
   * **On Failure:**
   * 1. onStepFailed() called
   * 2. Previously completed steps compensated in reverse
   * 3. Each compensation receives stepSnapshots[step.name] (not final data)
   * 4. onSagaFailed() called
   * 5. Error is re-thrown
   *
   * **On Success:**
   * 1. onSagaCompleted() called
   * 2. Result returned with sagaId, data, and 'COMPLETED' status
   *
   * @param definition Saga configuration: steps and initial data
   * @param sagaId Optional saga ID. If not provided, a UUID is generated. Store the returned sagaId to query state later.
   * @returns Saga execution result with sagaId, final data, and status
   * @throws Throws the error from the first failed step after all compensations
   */
  protected async executeSaga(
    definition: SagaDefinition<TData>,
    sagaId?: string,
  ): Promise<ExecuteSagaResult<TData>> {
    const id = sagaId ?? uuidv4();
    const { steps, data } = definition;

    // Validate unique step names
    const stepNames = steps.map((s) => s.name);
    if (new Set(stepNames).size !== stepNames.length) {
      throw new Error(
        `Saga "${this.sagaName}": duplicate step names detected: ${stepNames.join(', ')}`,
      );
    }

    const now = Date.now();
    let state: SagaState<TData> = {
      sagaId: id,
      sagaName: this.sagaName,
      currentStepName: null,
      stepSnapshots: {},
      data,
      status: 'RUNNING',
      createdAt: now,
      updatedAt: now,
    };

    await this._saveState(state);

    let currentData = data;

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];

      state = {
        ...state,
        currentStepName: step.name,
        updatedAt: Date.now(),
      };
      await this._saveState(state);

      try {
        await this._beforeStep(step.name, currentData);

        const result = await step.execute(currentData);
        currentData = result;

        state = {
          ...state,
          stepSnapshots: { ...state.stepSnapshots, [step.name]: result },
          data: currentData,
          status: i === steps.length - 1 ? 'COMPLETED' : 'RUNNING',
          updatedAt: Date.now(),
        };
        await this._saveState(state);

        await this._afterStep(step.name, currentData);
      } catch (stepError) {
        const err = stepError as Error;
        this.logger.error(
          `Step "${step.name}" failed: ${err.message}`,
          err.stack,
        );

        await this._stepFailed(step.name, err, currentData);

        state = {
          ...state,
          status: 'COMPENSATING',
          error: err.message,
          updatedAt: Date.now(),
        };
        await this._saveState(state);

        await this.handleStepFailure(id, steps, i, state.stepSnapshots);

        state = {
          ...state,
          status: 'FAILED',
          updatedAt: Date.now(),
        };
        await this._saveState(state);

        await this._sagaFailed(id, err);

        throw err;
      }
    }

    const result: ExecuteSagaResult<TData> = {
      sagaId: id,
      data: currentData,
      status: 'COMPLETED',
    };

    await this._sagaCompleted(result);

    return result;
  }

  private async handleStepFailure(
    _sagaId: string,
    steps: SagaStep<TData>[],
    failedStepIndex: number,
    snapshots: Record<string, TData>,
  ): Promise<void> {
    // Compensate steps in reverse order, starting from failedStepIndex - 1
    for (let i = failedStepIndex - 1; i >= 0; i--) {
      const step = steps[i];
      // Use the per-step snapshot for compensation
      const compensationData = snapshots[step.name];

      try {
        await this._beforeCompensate(step.name, compensationData);
        await step.compensate(compensationData);
        await this._afterCompensate(step.name, compensationData);
      } catch (compensationError) {
        this.logger.error(
          `Compensation failed for step "${step.name}": ${(compensationError as Error).message}`,
          (compensationError as Error).stack,
        );
      }
    }
  }

  // --- Private hook resolvers: check constructor hooks → protected overrides → defaults ---

  private async _saveState(state: SagaState<TData>): Promise<void> {
    if (this.hookOptions.onSaveState) {
      return this.hookOptions.onSaveState(state, this.ttlSeconds);
    }
    return this.onSaveState(state, this.ttlSeconds);
  }

  private async _loadState(sagaId: string): Promise<SagaState<TData> | null> {
    if (this.hookOptions.onLoadState) {
      return this.hookOptions.onLoadState(sagaId);
    }
    return this.onLoadState(sagaId);
  }

  private async _beforeStep(stepName: string, data: TData): Promise<void> {
    if (this.hookOptions.onBeforeStep) {
      return this.hookOptions.onBeforeStep(stepName, data);
    }
    return this.onBeforeStep(stepName, data);
  }

  private async _afterStep(stepName: string, data: TData): Promise<void> {
    if (this.hookOptions.onAfterStep) {
      return this.hookOptions.onAfterStep(stepName, data);
    }
    return this.onAfterStep(stepName, data);
  }

  private async _stepFailed(
    stepName: string,
    error: Error,
    data: TData,
  ): Promise<void> {
    if (this.hookOptions.onStepFailed) {
      return this.hookOptions.onStepFailed(stepName, error, data);
    }
    return this.onStepFailed(stepName, error, data);
  }

  private async _beforeCompensate(stepName: string, data: TData): Promise<void> {
    if (this.hookOptions.onBeforeCompensate) {
      return this.hookOptions.onBeforeCompensate(stepName, data);
    }
    return this.onBeforeCompensate(stepName, data);
  }

  private async _afterCompensate(stepName: string, data: TData): Promise<void> {
    if (this.hookOptions.onAfterCompensate) {
      return this.hookOptions.onAfterCompensate(stepName, data);
    }
    return this.onAfterCompensate(stepName, data);
  }

  private async _sagaCompleted(
    result: ExecuteSagaResult<TData>,
  ): Promise<void> {
    if (this.hookOptions.onSagaCompleted) {
      return this.hookOptions.onSagaCompleted(result);
    }
    return this.onSagaCompleted(result);
  }

  private async _sagaFailed(sagaId: string, error: Error): Promise<void> {
    if (this.hookOptions.onSagaFailed) {
      return this.hookOptions.onSagaFailed(sagaId, error);
    }
    return this.onSagaFailed(sagaId, error);
  }

  // --- Protected overridable methods (default implementations) ---

  /**
   * Persist saga state. Override to integrate with your persistence backend.
   *
   * Called: on saga initialization, after each step, and on failure.
   * Default: in-memory Map
   *
   * **Important:** Override this for durability (use Redis, PostgreSQL, etc.)
   *
   * @param state The saga state to persist
   * @param _ttl Time-to-live in seconds
   */
  protected async onSaveState(
    state: SagaState<TData>,
    _ttl: number,
  ): Promise<void> {
    this.memoryStore.set(state.sagaId, state);
  }

  /**
   * Load saga state by ID. Override to integrate with your persistence backend.
   *
   * Used to resume sagas or query their state.
   * Default: in-memory Map lookup
   *
   * **Important:** Override this for durability (use Redis, PostgreSQL, etc.)
   *
   * @param sagaId The saga ID to load
   * @returns The saga state, or null if not found
   */
  protected async onLoadState(sagaId: string): Promise<SagaState<TData> | null> {
    return this.memoryStore.get(sagaId) ?? null;
  }

  /**
   * Called before a step executes. Default: no-op. Override for observability.
   * @param _stepName The name of the step about to execute
   * @param _data The current saga data
   */
  protected async onBeforeStep(_stepName: string, _data: TData): Promise<void> {}

  /**
   * Called after a step completes successfully. Default: no-op. Override for observability.
   * @param _stepName The name of the step that completed
   * @param _data The saga data after the step
   */
  protected async onAfterStep(_stepName: string, _data: TData): Promise<void> {}

  /**
   * Called when a step fails. Default: no-op. Override for alerting or cleanup.
   * Called before compensation begins.
   * @param _stepName The name of the step that failed
   * @param _error The error thrown by the step
   * @param _data The saga data at the point of failure
   */
  protected async onStepFailed(
    _stepName: string,
    _error: Error,
    _data: TData,
  ): Promise<void> {}

  /**
   * Called before compensating a step. Default: no-op. Override for observability.
   * @param _stepName The name of the step being compensated
   * @param _data The per-step data snapshot for this step
   */
  protected async onBeforeCompensate(
    _stepName: string,
    _data: TData,
  ): Promise<void> {}

  /**
   * Called after a step's compensation completes. Default: no-op. Override for observability.
   * @param _stepName The name of the step that was compensated
   * @param _data The per-step data snapshot for this step
   */
  protected async onAfterCompensate(
    _stepName: string,
    _data: TData,
  ): Promise<void> {}

  /**
   * Called when the saga completes successfully. Default: no-op. Override for observability.
   * All steps have executed without error.
   * @param _result The complete saga result
   */
  protected async onSagaCompleted(
    _result: ExecuteSagaResult<TData>,
  ): Promise<void> {}

  /**
   * Called when the saga fails after all compensations. Default: no-op. Override for alerting.
   * @param _sagaId The saga ID
   * @param _error The error that caused the failure
   */
  protected async onSagaFailed(_sagaId: string, _error: Error): Promise<void> {}

  // --- Protected query methods ---

  /**
   * Query the current state of a saga by ID.
   *
   * @param sagaId The saga ID (returned from executeSaga)
   * @returns The saga state, or null if not found
   */
  protected async getSagaState(sagaId: string): Promise<SagaState<TData> | null> {
    return this._loadState(sagaId);
  }
}
