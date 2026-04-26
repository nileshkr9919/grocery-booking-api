import { SagaStep } from './saga-step.interface';

export interface SagaDefinition<TData> {
  steps: SagaStep<TData>[];
  data: TData;
}
