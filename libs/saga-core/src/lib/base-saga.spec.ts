import { BaseSaga } from './base-saga';
import { SagaDefinition } from './interfaces/saga-definition.interface';
import { SagaState } from './interfaces/saga-state.interface';
import { ExecuteSagaResult } from './interfaces/saga-result.interface';

interface TestData {
  orderId: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  value: number;
  compensatedSteps?: string[];
}

class TestSaga extends BaseSaga<TestData> {
  public onSaveStateCalls: SagaState<TestData>[] = [];
  public onLoadStateCalls: string[] = [];
  public onBeforeStepCalls: string[] = [];
  public onAfterStepCalls: string[] = [];
  public onStepFailedCalls: { stepName: string; error: Error }[] = [];
  public onBeforeCompensateCalls: string[] = [];
  public onAfterCompensateCalls: string[] = [];
  public onSagaCompletedCalls: ExecuteSagaResult<TestData>[] = [];
  public onSagaFailedCalls: { sagaId: string; error: Error }[] = [];

  public constructor(sagaName: string, options?: any) {
    super(sagaName, options);
  }

  protected async onSaveState(
    state: SagaState<TestData>,
    ttl: number,
  ): Promise<void> {
    this.onSaveStateCalls.push(state);
    return super.onSaveState(state, ttl);
  }

  protected async onLoadState(sagaId: string): Promise<SagaState<TestData> | null> {
    this.onLoadStateCalls.push(sagaId);
    return super.onLoadState(sagaId);
  }

  protected async onBeforeStep(_stepName: string, _data: TestData): Promise<void> {
    this.onBeforeStepCalls.push(_stepName);
  }

  protected async onAfterStep(_stepName: string, _data: TestData): Promise<void> {
    this.onAfterStepCalls.push(_stepName);
  }

  protected async onStepFailed(
    _stepName: string,
    _error: Error,
    _data: TestData,
  ): Promise<void> {
    this.onStepFailedCalls.push({ stepName: _stepName, error: _error });
  }

  protected async onBeforeCompensate(_stepName: string, _data: TestData): Promise<void> {
    this.onBeforeCompensateCalls.push(_stepName);
  }

  protected async onAfterCompensate(_stepName: string, _data: TestData): Promise<void> {
    this.onAfterCompensateCalls.push(_stepName);
  }

  protected async onSagaCompleted(
    _result: ExecuteSagaResult<TestData>,
  ): Promise<void> {
    this.onSagaCompletedCalls.push(_result);
  }

  protected async onSagaFailed(_sagaId: string, _error: Error): Promise<void> {
    this.onSagaFailedCalls.push({ sagaId: _sagaId, error: _error });
  }

  async runSaga(
    definition: SagaDefinition<TestData>,
    sagaId?: string,
  ): Promise<ExecuteSagaResult<TestData>> {
    return this.executeSaga(definition, sagaId);
  }

  async querySagaState(sagaId: string): Promise<SagaState<TestData> | null> {
    return this.getSagaState(sagaId);
  }
}

describe('BaseSaga', () => {
  let saga: TestSaga;

  beforeEach(() => {
    saga = new TestSaga('TEST_SAGA');
  });

  describe('Successful Saga Execution', () => {
    it('should execute all steps in order', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, value: data.value + 1 }),
            compensate: async () => {},
          },
          {
            name: 'STEP_2',
            execute: async (data) => ({ ...data, value: data.value + 10 }),
            compensate: async () => {},
          },
        ],
      };

      const result = await saga.runSaga(definition);

      expect(result.status).toBe('COMPLETED');
      expect(result.data.value).toBe(11);
      expect(saga.onBeforeStepCalls).toEqual(['STEP_1', 'STEP_2']);
      expect(saga.onAfterStepCalls).toEqual(['STEP_1', 'STEP_2']);
    });

    it('should return sagaId as UUID', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => data,
            compensate: async () => {},
          },
        ],
      };

      const result = await saga.runSaga(definition);

      expect(result.sagaId).toBeDefined();
      expect(result.sagaId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    });

    it('should call onSagaCompleted hook on success', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, status: 'COMPLETED' }),
            compensate: async () => {},
          },
        ],
      };

      const result = await saga.runSaga(definition);

      expect(saga.onSagaCompletedCalls).toHaveLength(1);
      expect(saga.onSagaCompletedCalls[0].sagaId).toBe(result.sagaId);
      expect(saga.onSagaCompletedCalls[0].status).toBe('COMPLETED');
    });

    it('should save state after each step', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, value: 5 }),
            compensate: async () => {},
          },
          {
            name: 'STEP_2',
            execute: async (data) => ({ ...data, value: 10 }),
            compensate: async () => {},
          },
        ],
      };

      await saga.runSaga(definition);

      // Should save: initial + after STEP_1 + after STEP_2 = 3 saves
      expect(saga.onSaveStateCalls.length).toBeGreaterThanOrEqual(3);
      expect(saga.onSaveStateCalls[0].status).toBe('RUNNING');
      expect(saga.onSaveStateCalls[0].currentStepName).toBeNull();
    });
  });

  describe('Failed Saga Execution with Compensation', () => {
    it('should throw error and compensate when step fails', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0, compensatedSteps: [] },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, value: 5 }),
            compensate: async (data) => {
              data.compensatedSteps?.push('STEP_1');
            },
          },
          {
            name: 'STEP_2',
            execute: async () => {
              throw new Error('Step 2 failed');
            },
            compensate: async () => {},
          },
        ],
      };

      await expect(saga.runSaga(definition)).rejects.toThrow('Step 2 failed');

      expect(saga.onBeforeCompensateCalls).toEqual(['STEP_1']);
      expect(saga.onAfterCompensateCalls).toEqual(['STEP_1']);
    });

    it('should compensate steps in reverse order', async () => {
      const compensationOrder: string[] = [];

      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, value: 5 }),
            compensate: async () => {
              compensationOrder.push('STEP_1');
            },
          },
          {
            name: 'STEP_2',
            execute: async (data) => ({ ...data, value: 10 }),
            compensate: async () => {
              compensationOrder.push('STEP_2');
            },
          },
          {
            name: 'STEP_3',
            execute: async () => {
              throw new Error('Step 3 failed');
            },
            compensate: async () => {},
          },
        ],
      };

      await expect(saga.runSaga(definition)).rejects.toThrow('Step 3 failed');

      expect(compensationOrder).toEqual(['STEP_2', 'STEP_1']);
    });

    it('should not compensate failed step', async () => {
      const compensatedSteps: string[] = [];

      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, value: 5 }),
            compensate: async () => {
              compensatedSteps.push('STEP_1');
            },
          },
          {
            name: 'STEP_2',
            execute: async () => {
              throw new Error('Step 2 failed');
            },
            compensate: async () => {
              compensatedSteps.push('STEP_2');
            },
          },
        ],
      };

      await expect(saga.runSaga(definition)).rejects.toThrow();

      expect(compensatedSteps).toEqual(['STEP_1']);
      expect(compensatedSteps).not.toContain('STEP_2');
    });

    it('should call onStepFailed hook', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async () => {
              throw new Error('Test error');
            },
            compensate: async () => {},
          },
        ],
      };

      await expect(saga.runSaga(definition)).rejects.toThrow();

      expect(saga.onStepFailedCalls).toHaveLength(1);
      expect(saga.onStepFailedCalls[0].stepName).toBe('STEP_1');
      expect(saga.onStepFailedCalls[0].error.message).toBe('Test error');
    });

    it('should call onSagaFailed hook', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async () => {
              throw new Error('Saga failed');
            },
            compensate: async () => {},
          },
        ],
      };

      await expect(saga.runSaga(definition)).rejects.toThrow();

      expect(saga.onSagaFailedCalls).toHaveLength(1);
      expect(saga.onSagaFailedCalls[0].error.message).toBe('Saga failed');
    });

    it('should mark saga state as FAILED', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async () => {
              throw new Error('Failed');
            },
            compensate: async () => {},
          },
        ],
      };

      await expect(saga.runSaga(definition)).rejects.toThrow();

      const failedState = saga.onSaveStateCalls.find((s) => s.status === 'FAILED');
      expect(failedState).toBeDefined();
      expect(failedState?.error).toBe('Failed');
    });
  });

  describe('Per-Step Snapshots', () => {
    it('should capture each step output in stepSnapshots', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, value: 5 }),
            compensate: async () => {},
          },
          {
            name: 'STEP_2',
            execute: async (data) => ({ ...data, value: 10 }),
            compensate: async () => {},
          },
        ],
      };

      const result = await saga.runSaga(definition);
      const finalState = await saga.querySagaState(result.sagaId);

      expect(finalState?.stepSnapshots['STEP_1'].value).toBe(5);
      expect(finalState?.stepSnapshots['STEP_2'].value).toBe(10);
    });

    it('should pass per-step snapshot to compensation, not final data', async () => {
      let compensationReceivedValue: number | undefined;

      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, value: 5 }),
            compensate: async (data) => {
              compensationReceivedValue = data.value;
            },
          },
          {
            name: 'STEP_2',
            execute: async (data) => ({ ...data, value: 100 }),
            compensate: async () => {},
          },
          {
            name: 'STEP_3',
            execute: async () => {
              throw new Error('Failed');
            },
            compensate: async () => {},
          },
        ],
      };

      await expect(saga.runSaga(definition)).rejects.toThrow();

      expect(compensationReceivedValue).toBe(5);
    });

    it('should allow compensation to reference correct step state', async () => {
      const compensationStates: TestData[] = [];

      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_A',
            execute: async (data) => ({ ...data, value: 100 }),
            compensate: async (data) => {
              compensationStates.push(data);
            },
          },
          {
            name: 'STEP_B',
            execute: async (data) => ({ ...data, value: 200 }),
            compensate: async () => {},
          },
          {
            name: 'STEP_C',
            execute: async () => {
              throw new Error('Failed');
            },
            compensate: async () => {},
          },
        ],
      };

      await expect(saga.runSaga(definition)).rejects.toThrow();

      expect(compensationStates[0].value).toBe(100);
    });
  });

  describe('Named Steps', () => {
    it('should reject duplicate step names', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'DUPLICATE',
            execute: async (data) => data,
            compensate: async () => {},
          },
          {
            name: 'DUPLICATE',
            execute: async (data) => data,
            compensate: async () => {},
          },
        ],
      };

      await expect(saga.runSaga(definition)).rejects.toThrow(
        /duplicate step names/i,
      );
    });

    it('should track currentStepName during execution', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'FIRST_STEP',
            execute: async (data) => data,
            compensate: async () => {},
          },
        ],
      };

      const result = await saga.runSaga(definition);
      const state = await saga.querySagaState(result.sagaId);

      expect(state?.stepSnapshots['FIRST_STEP']).toBeDefined();
    });
  });

  describe('Saga State Persistence', () => {
    it('should save initial state', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => data,
            compensate: async () => {},
          },
        ],
      };

      await saga.runSaga(definition);

      const initialState = saga.onSaveStateCalls[0];
      expect(initialState.status).toBe('RUNNING');
      expect(initialState.currentStepName).toBeNull();
      expect(initialState.data.value).toBe(0);
    });

    it('should support custom sagaId', async () => {
      const customId = 'custom-saga-id-123';

      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => data,
            compensate: async () => {},
          },
        ],
      };

      const result = await saga.runSaga(definition, customId);

      expect(result.sagaId).toBe(customId);
    });

    it('should query saga state by sagaId', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, value: 42 }),
            compensate: async () => {},
          },
        ],
      };

      const result = await saga.runSaga(definition);
      const queriedState = await saga.querySagaState(result.sagaId);

      expect(queriedState).toBeDefined();
      expect(queriedState?.data.value).toBe(42);
      expect(queriedState?.status).toBe('COMPLETED');
    });

    it('should return null for non-existent sagaId', async () => {
      const queriedState = await saga.querySagaState('non-existent-id');

      expect(queriedState).toBeNull();
    });

    it('should set timestamps', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => data,
            compensate: async () => {},
          },
        ],
      };

      const result = await saga.runSaga(definition);
      const state = await saga.querySagaState(result.sagaId);

      expect(state?.createdAt).toBeDefined();
      expect(state?.updatedAt).toBeDefined();
      expect(typeof state?.createdAt).toBe('number');
      expect(typeof state?.updatedAt).toBe('number');
    });
  });

  describe('Lifecycle Hooks Order', () => {
    it('should call hooks in correct order on success', async () => {
      const hookOrder: string[] = [];

      class OrderTrackingSaga extends TestSaga {
        public constructor(sagaName: string) {
          super(sagaName);
        }

        protected async onBeforeStep(stepName: string, _data: TestData): Promise<void> {
          hookOrder.push(`onBeforeStep:${stepName}`);
        }

        protected async onAfterStep(stepName: string, _data: TestData): Promise<void> {
          hookOrder.push(`onAfterStep:${stepName}`);
        }

        protected async onSagaCompleted(_result: ExecuteSagaResult<TestData>): Promise<void> {
          hookOrder.push('onSagaCompleted');
        }
      }

      const trackingSaga = new OrderTrackingSaga('TEST');

      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => data,
            compensate: async () => {},
          },
        ],
      };

      await trackingSaga.runSaga(definition);

      expect(hookOrder).toEqual([
        'onBeforeStep:STEP_1',
        'onAfterStep:STEP_1',
        'onSagaCompleted',
      ]);
    });

    it('should call hooks in correct order on failure', async () => {
      const hookOrder: string[] = [];

      class OrderTrackingSaga extends TestSaga {
        public constructor(sagaName: string) {
          super(sagaName);
        }

        protected async onBeforeStep(stepName: string, _data: TestData): Promise<void> {
          hookOrder.push(`onBeforeStep:${stepName}`);
        }

        protected async onStepFailed(
          stepName: string,
          _error: Error,
          _data: TestData,
        ): Promise<void> {
          hookOrder.push(`onStepFailed:${stepName}`);
        }

        protected async onBeforeCompensate(
          stepName: string,
          _data: TestData,
        ): Promise<void> {
          hookOrder.push(`onBeforeCompensate:${stepName}`);
        }

        protected async onAfterCompensate(
          stepName: string,
          _data: TestData,
        ): Promise<void> {
          hookOrder.push(`onAfterCompensate:${stepName}`);
        }

        protected async onSagaFailed(_sagaId: string, _error: Error): Promise<void> {
          hookOrder.push('onSagaFailed');
        }
      }

      const trackingSaga = new OrderTrackingSaga('TEST');

      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, value: 5 }),
            compensate: async () => {},
          },
          {
            name: 'STEP_2',
            execute: async () => {
              throw new Error('Failed');
            },
            compensate: async () => {},
          },
        ],
      };

      await expect(trackingSaga.runSaga(definition)).rejects.toThrow();

      expect(hookOrder).toEqual([
        'onBeforeStep:STEP_1',
        'onBeforeStep:STEP_2',
        'onStepFailed:STEP_2',
        'onBeforeCompensate:STEP_1',
        'onAfterCompensate:STEP_1',
        'onSagaFailed',
      ]);
    });
  });

  describe('Constructor Hooks Override', () => {
    it('should use constructor hooks over protected methods', async () => {
      const hookCalls: string[] = [];

      class CustomSaga extends TestSaga {
        public constructor(sagaName: string, options?: any) {
          super(sagaName, options);
        }

        protected async onBeforeStep(stepName: string, _data: TestData): Promise<void> {
          hookCalls.push(`override:${stepName}`);
        }

        async runTest(definition: SagaDefinition<TestData>) {
          return this.executeSaga(definition);
        }
      }

      const customSaga = new CustomSaga('TEST', {
        hooks: {
          onBeforeStep: async (stepName: string) => {
            hookCalls.push(`constructor:${stepName}`);
          },
        },
      });

      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => data,
            compensate: async () => {},
          },
        ],
      };

      await customSaga.runTest(definition);

      expect(hookCalls).toContain('constructor:STEP_1');
      expect(hookCalls).not.toContain('override:STEP_1');
    });
  });

  describe('Empty Steps', () => {
    it('should handle saga with single step', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'ONLY_STEP',
            execute: async (data) => ({ ...data, value: 99 }),
            compensate: async () => {},
          },
        ],
      };

      const result = await saga.runSaga(definition);

      expect(result.status).toBe('COMPLETED');
      expect(result.data.value).toBe(99);
    });
  });

  describe('Data Transformation', () => {
    it('should allow steps to transform data', async () => {
      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'ADD_VALUE',
            execute: async (data) => ({ ...data, value: data.value + 10 }),
            compensate: async () => {},
          },
          {
            name: 'MULTIPLY_VALUE',
            execute: async (data) => ({ ...data, value: data.value * 2 }),
            compensate: async () => {},
          },
          {
            name: 'UPDATE_STATUS',
            execute: async (data) => ({ ...data, status: 'COMPLETED' as const }),
            compensate: async () => {},
          },
        ],
      };

      const result = await saga.runSaga(definition);

      expect(result.data.value).toBe(20); // (0 + 10) * 2
      expect(result.data.status).toBe('COMPLETED');
    });
  });

  describe('Error Handling in Compensation', () => {
    it('should continue compensating even if compensation fails', async () => {
      const compensatedSteps: string[] = [];

      const definition: SagaDefinition<TestData> = {
        data: { orderId: 'order-1', status: 'PENDING', value: 0 },
        steps: [
          {
            name: 'STEP_1',
            execute: async (data) => ({ ...data, value: 5 }),
            compensate: async () => {
              compensatedSteps.push('STEP_1');
              throw new Error('Compensation error');
            },
          },
          {
            name: 'STEP_2',
            execute: async (data) => ({ ...data, value: 10 }),
            compensate: async () => {
              compensatedSteps.push('STEP_2');
            },
          },
          {
            name: 'STEP_3',
            execute: async () => {
              throw new Error('Saga error');
            },
            compensate: async () => {},
          },
        ],
      };

      await expect(saga.runSaga(definition)).rejects.toThrow('Saga error');

      expect(compensatedSteps).toContain('STEP_2');
      expect(compensatedSteps).toContain('STEP_1');
    });
  });
});
