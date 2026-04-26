# @saga/core

A framework-agnostic, zero-dependency saga orchestration library for TypeScript. Implements the **Saga pattern** with pluggable lifecycle hooks and configurable persistence.

## What is a Saga?

A **saga** is a design pattern for managing **distributed transactions** across multiple microservices. Instead of using traditional ACID transactions (which only work within a single database), a saga breaks a business process into a sequence of local transactions, each with an explicit **compensation** action to undo it if a later step fails.

### The Problem: Distributed Transactions

In a monolithic application, you use database transactions:
```sql
BEGIN TRANSACTION
  INSERT order
  DEDUCT inventory
  CHARGE payment
COMMIT  -- or ROLLBACK if anything fails
```

But in microservices, each service owns its database:
- Order Service DB
- Inventory Service DB  
- Payment Service DB

You can't use `ROLLBACK` across databases. If payment fails **after** inventory was deducted, the inventory remains deducted forever. **The solution: A saga that explicitly compensates (undoes) successful steps when a later step fails.**

### How Sagas Work: Example

**Order Processing Saga with 2 steps:**

```
Step 1: RESERVE_INVENTORY
  execute:   Reserve items from inventory service
  compensate: Release items back to inventory

Step 2: PROCESS_PAYMENT
  execute:   Charge customer
  compensate: Refund the payment
```

**Success case:**
```
RESERVE_INVENTORY ✅ → PROCESS_PAYMENT ✅
Done. Order is complete.
```

**Failure case (payment fails):**
```
RESERVE_INVENTORY ✅ → PROCESS_PAYMENT ❌
                           ↓
                    COMPENSATE in reverse:
                    Release inventory ✅
Order failed. Inventory is restored. No side effects.
```

### Two Types of Sagas

#### 1. **Choreography** (Event-Driven)
Services communicate via events. No central coordinator.
- ✅ Loose coupling, scalable
- ❌ Complex, hard to debug, compensation logic spread across services

#### 2. **Orchestration** (Coordinator) — *This Library*
A central orchestrator tells each service what to do and controls the flow.
- ✅ Clear, observable, easy to debug
- ✅ All state in one place
- ✅ Compensation logic centralized

**@saga/core uses Orchestration** because it's simpler, more observable, and easier to debug.

## Features

- ✅ **Framework-agnostic** — works with NestJS, Express, Node.js, and beyond
- ✅ **Zero external dependencies** — only requires `uuid`
- ✅ **Pluggable persistence** — override hooks to use any backend (Redis, PostgreSQL, in-memory, etc.)
- ✅ **Lifecycle hooks** — observe and customize saga execution at every step
- ✅ **Automatic compensation** — on step failure, automatically compensate successful steps in reverse
- ✅ **Per-step snapshots** — each step's data is captured for reliable compensation
- ✅ **Named steps** — stable step identifiers that survive reordering and schema changes
- ✅ **Built-in in-memory store** — works out of the box without setup

## Key Features Explained

### Per-Step Snapshots
Each step's output is captured separately:
```typescript
stepSnapshots: {
  'RESERVE_INVENTORY': { items: [...], status: 'PENDING' },
  'PROCESS_PAYMENT': { items: [...], paymentId: 'pay_123' }
}
```
When compensating, each step receives **its own snapshot**, not the final mutated data. This prevents subtle bugs where compensation receives unexpected state.

### Named Steps (Not Numeric Indices)
Steps are identified by string names, not array indices:
```typescript
{ name: 'RESERVE_INVENTORY', execute, compensate },
{ name: 'PROCESS_PAYMENT', execute, compensate }
```
If you add/reorder/remove steps later, existing saga definitions still work. Numeric indices are fragile.

### Saga State Persistence
The entire saga state is persisted at every step:
```typescript
interface SagaState<TData> {
  sagaId: string;           // UUID for future queries
  currentStepName: string;  // Which step are we on?
  stepSnapshots: {...};     // Each step's output
  status: 'RUNNING' | 'COMPLETED' | 'FAILED' | 'COMPENSATING';
  error?: string;           // Error message if failed
  // ... timestamps, etc
}
```
If the orchestrator crashes mid-saga, you can **resume from the exact step** where it left off. No work is lost.

### Lifecycle Hooks
Observe and customize execution without changing the core logic:
- `onBeforeStep / onAfterStep` — logging, metrics
- `onStepFailed` — alerting
- `onBeforeCompensate / onAfterCompensate` — observability
- `onSagaCompleted / onSagaFailed` — business events
- `onSaveState / onLoadState` — persistence backend

### Pluggable Persistence
Default in-memory store works out of the box. Override for any backend:
```typescript
// In-memory (no setup needed)
const saga = new OrderSaga();

// With Redis
class OrderSagaWithRedis extends BaseSaga<OrderData> {
  protected async onSaveState(state, ttl) {
    await redis.set(`saga:${state.sagaId}`, JSON.stringify(state), ttl);
  }
}
```

## Installation

```bash
npm install @saga/core
```

## Quick Start

### Define Your Data Model

```typescript
interface OrderData {
  orderId: string;
  items: { itemId: string; quantity: number }[];
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  paymentId?: string;
}
```

### Create Your Saga

```typescript
import { BaseSaga, SagaDefinition, ExecuteSagaResult, SagaState } from '@saga/core';

class OrderSaga extends BaseSaga<OrderData> {
  constructor(private redis: RedisClient) {
    super('ORDER_SAGA', { ttlSeconds: 86400 });
  }

  // Override persistence hooks
  protected async onSaveState(state: SagaState<OrderData>, ttl: number) {
    await this.redis.set(
      `saga:${state.sagaId}`,
      JSON.stringify(state),
      ttl
    );
  }

  protected async onLoadState(sagaId: string) {
    const data = await this.redis.get(`saga:${sagaId}`);
    return data ? JSON.parse(data) : null;
  }

  async processOrder(data: OrderData): Promise<ExecuteSagaResult<OrderData>> {
    const definition: SagaDefinition<OrderData> = {
      steps: [
        {
          name: 'RESERVE_INVENTORY',
          execute: async (order) => {
            // Call inventory service
            await this.inventoryService.reserve(order.items);
            return order;
          },
          compensate: async (order) => {
            // Release inventory on failure
            await this.inventoryService.release(order.items);
          },
        },
        {
          name: 'PROCESS_PAYMENT',
          execute: async (order) => {
            const paymentId = await this.paymentService.charge(order);
            return { ...order, paymentId, status: 'COMPLETED' };
          },
          compensate: async (order) => {
            if (order.paymentId) {
              await this.paymentService.refund(order.paymentId);
            }
          },
        },
      ],
      data,
    };

    return this.executeSaga(definition);
  }
}
```

### Use It

```typescript
const saga = new OrderSaga(redisClient);

try {
  const result = await saga.processOrder({
    orderId: 'order-123',
    items: [{ itemId: 'item-1', quantity: 2 }],
    status: 'PENDING',
  });

  console.log(result.sagaId);     // UUID returned
  console.log(result.status);     // 'COMPLETED'
  console.log(result.data.paymentId); // Payment ID
} catch (error) {
  console.error('Saga failed:', error);
  // All compensations have already been executed in reverse order
}
```

## Lifecycle Hooks

### Persistence Hooks

Override these to control how saga state is stored and retrieved.

#### `onSaveState(state, ttlSeconds)`
Called whenever saga state changes (initial, after each step, on failure). Default: in-memory `Map`.

```typescript
protected async onSaveState(state: SagaState<TData>, ttl: number) {
  await db.sagas.upsert({ id: state.sagaId, ...state }, { ttl });
}
```

#### `onLoadState(sagaId)`
Called to retrieve saga state. Default: in-memory lookup. Return `null` if not found.

```typescript
protected async onLoadState(sagaId: string) {
  return db.sagas.findById(sagaId);
}
```

### Observability Hooks

Override these to observe execution without changing behavior. Defaults: no-op.

#### `onBeforeStep(stepName, data)`
Fired before a step executes.

```typescript
protected async onBeforeStep(stepName: string, data: TData) {
  console.log(`Starting step: ${stepName}`);
}
```

#### `onAfterStep(stepName, data)`
Fired after a step completes successfully.

```typescript
protected async onAfterStep(stepName: string, data: TData) {
  this.metrics.recordStepSuccess(stepName);
}
```

#### `onStepFailed(stepName, error, data)`
Fired when a step throws an error, before compensation starts.

```typescript
protected async onStepFailed(stepName: string, error: Error, data: TData) {
  this.logger.error(`Step ${stepName} failed`, { error, data });
}
```

#### `onBeforeCompensate(stepName, data)`
Fired before a compensation runs (during rollback).

```typescript
protected async onBeforeCompensate(stepName: string, data: TData) {
  console.log(`Compensating step: ${stepName}`);
}
```

#### `onAfterCompensate(stepName, data)`
Fired after a compensation completes.

```typescript
protected async onAfterCompensate(stepName: string, data: TData) {
  this.metrics.recordCompensation(stepName);
}
```

#### `onSagaCompleted(result)`
Fired when the saga finishes successfully.

```typescript
protected async onSagaCompleted(result: ExecuteSagaResult<TData>) {
  this.logger.info(`Saga ${result.sagaId} completed`);
}
```

#### `onSagaFailed(sagaId, error)`
Fired when the saga fails after all compensations.

```typescript
protected async onSagaFailed(sagaId: string, error: Error) {
  this.alerts.notify(`Saga ${sagaId} failed: ${error.message}`);
}
```

## Constructor Hooks (Alternative to Subclassing)

Pass hooks via `SagaOptions` instead of overriding methods:

```typescript
const saga = new OrderSaga('ORDER_SAGA', {
  ttlSeconds: 86400,
  logger: customLogger,
  hooks: {
    onSaveState: async (state, ttl) => {
      await redis.set(`saga:${state.sagaId}`, JSON.stringify(state), ttl);
    },
    onAfterStep: async (stepName, data) => {
      await metrics.record(`saga.step.${stepName}.completed`);
    },
  },
});
```

**Precedence:** Constructor hooks override protected methods override built-in defaults.

## Types Reference

### `SagaStep<TData>`

```typescript
interface SagaStep<TData> {
  name: string;  // Unique, stable identifier for this step
  execute: (data: TData) => Promise<TData>;  // Execute the step
  compensate: (data: TData) => Promise<void>;  // Undo the step
}
```

### `SagaState<TData>`

```typescript
interface SagaState<TData> {
  sagaId: string;  // Unique saga run ID
  sagaName: string;  // Saga name (from constructor)
  currentStepName: string | null;  // Currently executing step or null
  stepSnapshots: Record<string, TData>;  // Per-step data snapshots
  data: TData;  // Latest data after all steps
  status: 'RUNNING' | 'COMPLETED' | 'FAILED' | 'COMPENSATING';
  error?: string;  // Error message if status is FAILED
  createdAt: number;  // Timestamp
  updatedAt: number;  // Timestamp
}
```

### `ExecuteSagaResult<TData>`

```typescript
interface ExecuteSagaResult<TData> {
  sagaId: string;  // The saga run ID (auto-generated UUID)
  data: TData;  // Final data after all steps
  status: 'COMPLETED' | 'FAILED';
}
```

### `SagaOptions<TData>`

```typescript
interface SagaOptions<TData> {
  ttlSeconds?: number;  // State TTL (default: 86400 = 24h)
  logger?: SagaLogger;  // Custom logger
  hooks?: SagaLifecycleHooks<TData>;  // Lifecycle callbacks
}
```

## How It Works

### Execution Flow

1. **Initialize** — Create saga state, save to persistence
2. **Execute Steps** — For each step:
   - Save `currentStepName`, fire `onBeforeStep`
   - Run step's `execute()` function
   - Capture result in `stepSnapshots[step.name]`
   - Update saga state, fire `onAfterStep`
3. **On Success** — Fire `onSagaCompleted`, return result
4. **On Failure** — Fire `onStepFailed`, then:
   - Mark status as `'COMPENSATING'`
   - For each completed step (in reverse):
     - Fire `onBeforeCompensate`
     - Run step's `compensate()` with **that step's snapshot** (not final data)
     - Fire `onAfterCompensate`
   - Mark status as `'FAILED'`, fire `onSagaFailed`
   - Re-throw error

### Key Design Decisions

**Per-Step Snapshots**
Each step's result is saved in `stepSnapshots[step.name]`. When compensating step N, the library passes its original snapshot, not the mutated final data. This ensures compensation receives the state it actually produced.

**Named Steps**
Steps identified by `name: string`, not array index. Adding/removing/reordering steps doesn't break existing saga runs that are resuming from a persisted state.

**Lifecycle Hooks**
Hooks are observational by default (no-op). Override them to add logging, metrics, alerts, or custom business logic without changing the core orchestration.

**Precedence**
Constructor hooks take precedence over protected method overrides, which take precedence over built-in defaults. This allows clients to mix strategies: override for persistence, inject for metrics.

## Examples

### With Express.js

```typescript
import express from 'express';
import { BaseSaga } from '@saga/core';

class PaymentSaga extends BaseSaga<PaymentData> {
  // ... implementation
}

const app = express();
const saga = new PaymentSaga('PAYMENT', { logger: console });

app.post('/payments', async (req, res) => {
  try {
    const result = await saga.processPayment(req.body);
    res.json({ sagaId: result.sagaId, status: result.status });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

### With Observability (Prometheus, etc.)

```typescript
class OrderSaga extends BaseSaga<OrderData> {
  protected async onAfterStep(stepName: string) {
    metrics.gauge('saga.step.duration', Date.now() - this.stepStart, {
      step: stepName,
      saga: 'ORDER',
    });
  }

  protected async onSagaFailed(sagaId: string, error: Error) {
    metrics.counter('saga.failed', 1, { saga: 'ORDER', reason: error.message });
  }
}
```

### Querying Saga State

```typescript
const saga = new OrderSaga(redis);

// Execute saga
const { sagaId } = await saga.processOrder(orderData);

// Later, query the saga state
const state = await saga.getSagaState(sagaId);
console.log(state.status, state.currentStepName, state.stepSnapshots);
```

## Error Handling

If any step throws or any compensation throws:
1. Step error → triggers compensation chain
2. Compensation error → logged but doesn't re-throw (saga continues compensating other steps)
3. Saga error → re-thrown to caller after all compensation attempts

## When to Use Sagas

### ✅ Use Sagas When:
- You have a business process spanning **multiple microservices**
- Each step has a **compensating action** (refund, release, cancel, etc.)
- You need **strong consistency** (all-or-nothing semantics)
- You want **centralized, observable control flow**
- You need to **persist saga state** for durability and resumption
- You want a **clear, readable workflow** in code

### ❌ Don't Use Sagas When:
- You have only **one service** (use database transactions instead)
- **Steps don't need compensation** (no rollback semantics needed)
- You prefer **eventual consistency** (use choreography/events instead)
- Compensation is **expensive or impossible** (non-idempotent operations)
- You have very high throughput with simple linear workflows

### Comparison Table

| Feature | ACID Transactions | Saga (This Library) | Event Choreography |
|---------|-------------------|--------------------|--------------------|
| **Scope** | Single DB | Multiple services | Multiple services |
| **Control** | Database | Orchestrator | Events |
| **Consistency** | Strong | Strong | Eventual |
| **State** | Single source | Centralized | Distributed |
| **Compensation** | ROLLBACK | Explicit | Event-based |
| **Observability** | High | High | Low |
| **Debuggability** | Easy | Medium | Hard |
| **Complexity** | Low | Medium | High |

## Best Practices

1. **Make steps idempotent** — Step may be executed multiple times in a distributed retry scenario
2. **Make compensation idempotent** — Compensation may retry if it fails and is resumed
3. **Use stable step names** — Don't rename or reorder steps; append new ones
4. **Handle partial compensation** — Some compensations may succeed while others fail; design for resilience
5. **Log comprehensively** — Use hooks to capture execution flow for debugging
6. **Set reasonable TTLs** — Saga state is temporary; set `ttlSeconds` based on how long sagas take
7. **Store sagaId** — After executing a saga, store the returned `sagaId` if you need to query state later
8. **Design for failures** — Assume network calls will timeout; set timeouts and handle gracefully

## License

MIT
