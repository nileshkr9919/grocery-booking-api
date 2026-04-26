# Grocery Booking API — HLD & LLD

---

## Part 1: High-Level Design (HLD)

### 1.1 System Overview

The Grocery Booking API is a **microservices-based** backend system that allows users to browse grocery items, place orders, and for admins to manage the catalog and inventory. The system is built with NestJS and uses **Redis pub/sub** as the inter-service communication transport, **PostgreSQL** for persistent storage, and **Redis** as a caching layer.

---

### 1.2 Service Architecture

```
                        ┌─────────────────────────────────────────────┐
                        │              Client (Browser / App)          │
                        └──────────────────────┬──────────────────────┘
                                               │ HTTP
                        ┌──────────────────────▼──────────────────────┐
                        │         API Gateway (grocery-booking-api)    │
                        │               Port: 3000                     │
                        │  • JWT Auth Guard (validates via auth svc)   │
                        │  • Roles Guard (ADMIN / USER)                │
                        │  • Routes & forwards requests via Redis      │
                        │  • Swagger at /api/docs                      │
                        └──┬───────┬────────┬──────────┬──────────────┘
                           │       │        │          │          │
                     Redis │ Redis │  Redis │    Redis │    Redis │ pub/sub
                           │       │        │          │          │
          ┌────────────────┘  ┌────┘   ┌───┘   ┌──────┘  ┌──────┘
          │                   │        │        │          │
┌─────────▼──────┐  ┌─────────▼──┐  ┌─▼───────▼──┐  ┌───▼────────────┐
│  Auth Service  │  │Admin Service│  │User Service│  │ Order Service  │
│   Port: 3001   │  │ Port: 3002  │  │ Port: 3003 │  │  Port: 3004    │
│                │  │             │  │            │  │                │
│ • Register     │  │ • CRUD item │  │ • CRUD user│  │ • Process order│
│ • Login (JWT)  │  │ • Manage inv│  │ • Get orders│  │ • Order Saga   │
│ • Validate tok │  │             │  │            │  │ • Idempotency  │
└───────┬────────┘  └──────┬──────┘  └─────┬──────┘  └──────┬─────────┘
        │                  │               │                  │
        │ PostgreSQL        │ PostgreSQL    │ PostgreSQL       │ PostgreSQL
        │ (auth_db)        │ (admin_db)    │ (user_db)        │ (order_db)
        └──────────────────┴───────────────┴──────────────────┘
                                                               │
                                               ┌──────────────▼─────────┐
                                               │   Inventory Service    │
                                               │      Port: 3005        │
                                               │                        │
                                               │ • Check inventory      │
                                               │ • Reserve inventory    │
                                               │ • Release inventory    │
                                               │ • Update stock level   │
                                               └──────────┬─────────────┘
                                                          │ PostgreSQL
                                                          │ (inventory_db)
```

---

### 1.3 Communication Patterns

| Pattern | Used For | Transport |
|---|---|---|
| **Request/Response** (`send`) | Synchronous queries (login, validate token, create order) | Redis pub/sub |
| **Event/Emit** (`emit`) | Fire-and-forget notifications (inventory updates) | Redis pub/sub |
| **HTTP** | Client → Gateway only | REST over HTTP |

**Redis DBs:**
- `DB 0` — Application cache (user objects, grocery items, inventory levels)
- `DB 1` — NestJS microservice transport (message routing)

---

### 1.4 Authentication & Authorization

```
Client → Gateway (POST /auth/login)
  └─► send(AUTH_LOGIN) → Auth Service
        ├─► send(USER_GET, {email}) → User Service → PostgreSQL
        ├─► bcrypt.compare(password, hash)
        └─► jwtService.sign({sub, email, role}) → returns {token}

Client → Gateway (any protected route, Authorization: Bearer <token>)
  └─► AuthGuard.canActivate()
        └─► send(AUTH_VALIDATE_TOKEN, token) → Auth Service
              └─► jwtService.verify(token) → returns {userId, email, role, isValid}
              └─► attach user to request.user
  └─► RolesGuard.canActivate()
        └─► check request.user.role against @Roles() decorator
```

**Roles:**
- `USER` — browse items, place orders, view own orders
- `ADMIN` — all USER permissions + manage catalog + manage inventory

---

### 1.5 Order Processing Flow (Saga Pattern)

```
Client → POST /orders (JWT: USER)
  └─► Gateway → send(ORDER_PROCESS, {userId, items, totalAmount})
        └─► Order Service: processOrder()
              ├─► Check idempotency key in Redis
              ├─► Create Order (status: PENDING) in PostgreSQL
              ├─► Store idempotency key in Redis (TTL 24h)
              └─► Execute OrderSaga:
                    Step 1: send(INVENTORY_RESERVE, {orderId, items})
                              └─► Inventory Service:
                                    ├─► Check availability per item
                                    ├─► Deduct quantities in PostgreSQL
                                    ├─► Store reservation in Redis (TTL 24h)
                                    └─► return {success: true}
                    Step 2: Payment (dummy — always succeeds)
                              └─► return {paymentId: "dummy-payment-<orderId>"}
                    ✅ Success → Update Order status: COMPLETED
                    ❌ Failure → Compensate: emit(INVENTORY_RELEASE, {orderId, items})
                                            → Inventory Service restores stock
                                → Update Order status: FAILED
```

---

### 1.6 Data Consistency Strategy

| Concern | Strategy |
|---|---|
| Duplicate orders | Idempotency key (Redis, TTL 24h) |
| Saga state tracking | Redis keys `saga:ORDER_SAGA:<sagaId>` (TTL 24h) |
| Inventory cache | Cache-Aside (Redis, TTL 1h); invalidated on update |
| User profile cache | Write-Through (set on create/update, del on remove) |
| Saga compensation | Reverse-step compensation (release inventory on failure) |

---

### 1.7 API Endpoints (Gateway — Port 3000)

#### Public (no auth required)
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login and get JWT token |

#### User (requires `USER` or `ADMIN` role)
| Method | Path | Description |
|---|---|---|
| GET | `/api/items/available` | Browse available grocery items |
| POST | `/api/orders` | Place a new order |
| GET | `/api/orders/:userId` | Get all orders for a user |

#### Admin (requires `ADMIN` role)
| Method | Path | Description |
|---|---|---|
| POST | `/api/items` | Create a grocery item |
| PUT | `/api/items/:itemId` | Update a grocery item |
| DELETE | `/api/items/:itemId` | Delete a grocery item |
| PUT | `/api/inventory/:itemId` | Update stock level for an item |

---

## Part 2: Low-Level Design (LLD)

### 2.1 Entity Schemas

#### User Entity (`users` table — user_db)
```typescript
User {
  id:        UUID (PK, auto-generated)
  email:     VARCHAR (unique, not null)
  password:  VARCHAR (bcrypt hash, not null)
  role:      ENUM('ADMIN', 'USER') default 'USER'
  createdAt: TIMESTAMP
  updatedAt: TIMESTAMP
}
```

#### GroceryItem Entity (`grocery_item` table — admin_db / inventory_db)
```typescript
GroceryItem {
  id:          UUID (PK, auto-generated)
  name:        VARCHAR
  description: TEXT
  price:       DECIMAL(10,2)
  quantity:    INTEGER (available stock)
  unit:        VARCHAR (e.g. 'kg', 'pcs')
  categories:  VARCHAR[] (simple-array)
  createdAt:   TIMESTAMP
  updatedAt:   TIMESTAMP
}
```

#### Order Entity (`orders` table — order_db / user_db)
```typescript
Order {
  id:          UUID (PK, auto-generated)
  userId:      UUID (FK → users.id)
  totalAmount: DECIMAL(10,2)
  status:      ENUM('PENDING','PROCESSING','COMPLETED','CANCELLED','FAILED')
  items:       OrderItem[] (one-to-many, eager, cascade)
  createdAt:   TIMESTAMP
  updatedAt:   TIMESTAMP
}

OrderItem {
  id:            UUID (PK, auto-generated)
  orderId:       UUID (FK → orders.id)
  groceryItemId: UUID (FK → grocery_item.id)
  quantity:      INTEGER
  price:         DECIMAL(10,2)
}
```

---

### 2.2 Redis Key Schemas

| Key Pattern | Type | Value | TTL |
|---|---|---|---|
| `user:<userId>` | String | JSON serialized User | None |
| `item:<itemId>` | String | JSON serialized GroceryItem | 3600s (1h) |
| `inventory:<itemId>` | String | quantity as string | None |
| `order:<idempotencyKey>` | String | orderId | 86400s (24h) |
| `reservation:<orderId>` | String | `"true"` | 86400s (24h) |
| `token:<userId>` | String | token (for logout/invalidation) | None |
| `saga:ORDER_SAGA:<sagaId>` | String | JSON SagaState | 86400s (24h) |
| `saga:ORDER_SAGA:<sagaId>:step:<n>` | String | JSON step result | 86400s (24h) |
| `saga:ORDER_SAGA:<sagaId>:events` | List | JSON SagaEvent[] | 86400s (24h) |

---

### 2.3 Message Patterns (Redis pub/sub)

#### Auth Service (listens on)
| Pattern | Payload | Returns |
|---|---|---|
| `auth:register` | `{email, password}` | `User` |
| `auth:login` | `{email, password}` | `{token: string}` |
| `auth:validate_token` | `token: string` | `{userId, email, role, isValid}` |
| `auth:logout` | `{userId}` | `void` |

#### User Service (listens on)
| Pattern | Payload | Returns |
|---|---|---|
| `user:create` | `CreateUserDto` | `User` |
| `user:get` | `{email}` or `{id}` | `User` |
| `user:get_all` | `{}` | `User[]` |
| `user:update` | `{id, updates}` | `User` |
| `user:delete` | `{id}` | `void` |
| `user:order:list` | `{userId}` | `Order[]` |
| `user:order:get` | `{userId, orderId}` | `Order` |

#### Admin Service (listens on)
| Pattern | Payload | Returns |
|---|---|---|
| `admin:item:create` | `CreateGroceryItemDto` | `GroceryItem` |
| `admin:item:list` | `{}` | `GroceryItem[]` |
| `admin:item:get` | `{id}` | `GroceryItem` |
| `admin:item:update` | `{id, ...updates}` | `GroceryItem` |
| `admin:item:delete` | `{id}` | `void` |
| `admin:inventory:update` | `{id, quantity}` | `GroceryItem` |

#### Order Service (listens on)
| Pattern | Payload | Returns |
|---|---|---|
| `order:process` | `CreateOrderDto` | `Order` |
| `order:get` | `{orderId}` | `Order` |
| `order:get_all` | `{userId}` | `Order[]` |
| `order:update` | `{orderId, status}` | `Order` |
| `user:order:list` | `{userId}` | `Order[]` |

#### Inventory Service (listens on)
| Pattern | Payload | Returns |
|---|---|---|
| `user:item:list` | `{}` | `GroceryItem[]` |
| `inventory:check` | `{itemId}` | `{available, quantity}` |
| `inventory:reserve` | `{orderId, items[]}` | `{success: boolean}` |
| `inventory:release` | `{orderId, items[]}` | `void` |
| `inventory:update` | `{itemId, quantity}` | `GroceryItem` |

---

### 2.4 Service Module Structure

```
apps/
├── grocery-booking-api/         # API Gateway (HTTP)
│   └── src/
│       ├── app/
│       │   ├── app.module.ts    # Registers all 5 Redis clients + guards
│       │   ├── app.controller.ts # All HTTP routes
│       │   ├── app.service.ts   # forwardRequest/forwardEvent helpers
│       │   └── guards/
│       │       ├── auth.guard.ts    # Validates JWT via auth-service
│       │       └── roles.guard.ts   # RBAC using @Roles decorator
│       ├── config/
│       │   └── configuration.ts # Typed config via @nestjs/config
│       └── main.ts              # NestFactory.create (HTTP server)
│
├── auth-service/                # Microservice (Redis transport)
│   └── src/
│       ├── app/
│       │   ├── app.module.ts    # Root: TypeORM setup + imports AuthModule
│       │   └── auth/
│       │       ├── auth.module.ts   # JwtModule + RedisModule + USER_SERVICE client
│       │       ├── auth.controller.ts # @MessagePattern handlers
│       │       ├── auth.service.ts    # register, login, validateToken, logout
│       │       └── strategies/
│       │           └── jwt.strategy.ts # PassportStrategy (JWT)
│       └── main.ts              # NestFactory.createMicroservice (Redis)
│
├── user-service/                # Microservice (Redis transport)
│   └── src/
│       ├── app.module.ts        # Root: imports UserModule
│       └── app/user/
│           ├── user.module.ts   # TypeORM (User, Order) + RedisModule
│           ├── user.controller.ts # @MessagePattern handlers
│           └── user.service.ts    # CRUD + caching + orders
│
├── admin-service/               # Microservice (Redis transport)
│   └── src/
│       └── app/admin/
│           ├── admin.module.ts  # TypeORM (GroceryItem) + RedisModule
│           ├── admin.controller.ts # @MessagePattern handlers
│           └── admin.service.ts   # CRUD grocery items + notify inventory
│
├── order-service/               # Microservice (Redis transport)
│   └── src/
│       └── app/order/
│           ├── order.module.ts  # TypeORM (Order, OrderItem) + RedisModule
│           ├── order.controller.ts # @MessagePattern handlers
│           ├── order.service.ts    # processOrder (idempotency + saga)
│           └── sagas/
│               └── order.saga.ts   # OrderSaga (reserve → payment)
│
├── inventory-service/           # Microservice (Redis transport)
│   └── src/
│       └── app/inventory/
│           ├── inventory.module.ts # TypeORM (GroceryItem) + RedisModule
│           ├── inventory.controller.ts # @MessagePattern handlers
│           └── inventory.service.ts   # check/reserve/release + caching
│
libs/
└── shared/                      # Shared library (@order-management-api/shared)
    └── src/lib/
        ├── decorators/          # @Public(), @Roles()
        ├── dtos/                # CreateUserDto, CreateOrderDto, etc.
        ├── entities/            # User, Order, OrderItem, GroceryItem
        ├── enums/               # UserRole, OrderStatus, MessagePatterns
        ├── interfaces/          # SagaStep, SagaDefinition, OrderSagaData
        ├── redis/               # RedisModule, RedisService, redisConfig
        ├── saga/                # BaseSaga<TData>
        └── strategies/          # ClientStrategy, ClientStrategyFactory
```

---

### 2.5 Saga Pattern — OrderSaga Detail

```
OrderSaga extends BaseSaga<OrderSagaData>

OrderSagaData {
  orderId:        string
  userId:         string
  items:          {itemId, quantity, price}[]
  status:         OrderStatus
  idempotencyKey: string
  totalAmount:    number
  paymentId?:     string
}

Steps:
  [0] Reserve Inventory
      execute:    send(INVENTORY_RESERVE, {orderId, items})
                  → if !success: throw (triggers compensation)
                  → else: return {...data, paymentId: 'dummy-...', status: COMPLETED}
      compensate: emit(INVENTORY_RELEASE, {orderId, items})

Saga state stored in Redis under key: saga:ORDER_SAGA:<sagaId>
Events stored in Redis list: saga:ORDER_SAGA:<sagaId>:events
Each step result: saga:ORDER_SAGA:<sagaId>:step:<n>
All keys expire in 24 hours.
```

---

### 2.6 Client Strategy Pattern (Gateway)

The gateway uses a Strategy pattern to abstract microservice clients:

```
ClientStrategyFactory
  ├── getStrategy('auth')      → AuthClientStrategy      → CLIENT_PROXY('AUTH_SERVICE')
  ├── getStrategy('admin')     → AdminClientStrategy     → CLIENT_PROXY('ADMIN_SERVICE')
  ├── getStrategy('user')      → UserClientStrategy      → CLIENT_PROXY('USER_SERVICE')
  ├── getStrategy('order')     → OrderClientStrategy     → CLIENT_PROXY('ORDER_SERVICE')
  └── getStrategy('inventory') → InventoryClientStrategy → CLIENT_PROXY('INVENTORY_SERVICE')

AppService.forwardRequest(service, pattern, data)
  └─► factory.getStrategy(service).getClient().send(pattern, data)
```

---

### 2.7 Bugs Found & Fixed

| # | Location | Bug | Fix |
|---|---|---|---|
| 1 | `user-service/src/main.ts` | Imports empty `./app/app.module` instead of `./app.module` (UserModule) | Changed import path |
| 2 | `admin-service/src/main.ts` | Imports empty `./app/app.module` instead of AdminModule | Import AdminModule directly |
| 3 | `inventory-service/src/main.ts` | Imports empty `./app/app.module` instead of InventoryModule | Import InventoryModule directly |
| 4 | `order-service/order.controller.ts` | Uses HTTP decorators (`@Post`, `@Get`, `@Put`) in a Redis microservice context | Rewrote with `@MessagePattern` |
| 5 | `auth-service/auth.service.ts` | `validateToken()` returns `boolean` but `AuthGuard` expects `{userId, email, role, isValid}` | Returns decoded JWT payload |
| 6 | `auth-service/auth.module.ts` | Duplicate `TypeOrmModule.forRootAsync` (already in `app.module.ts`) + unused `AUTH_SERVICE` client injection | Removed duplicates |
| 7 | `user-service/user.controller.ts` | `@Inject('USER_SERVICE')` on `UserService` constructor (wrong DI) | Removed `@Inject` token |
| 8 | `user-service/user.controller.ts` | `USER_GET` passes payload as `id` string but auth-service sends `{email: string}` | Handler now routes by `email` or `id` |
| 9 | `gateway/app.controller.ts` | `getUserOrders` forwards `USER_LIST_ITEMS` pattern to order service | Changed to `USER_LIST_ORDERS` |
| 10 | `inventory-service/inventory.service.ts` | No `getItems()` method — `USER_LIST_ITEMS` pattern had no handler | Added `getItems()` + controller handler |
| 11 | `order-service/order.service.ts` | No `getOrdersByUserId()` — `USER_LIST_ORDERS` pattern had no handler | Added `getOrdersByUserId()` |

---

### 2.8 Environment Variables

```env
# App
API_PORT=3000
API_GLOBAL_PREFIX=api
NODE_ENV=development

# JWT
JWT_SECRET=your-super-secret-key
JWT_EXPIRES_IN=24h

# Redis (Cache DB 0)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_CACHE_TTL=3600

# Redis (Transport DB 1)
REDIS_TRANSPORT_DB=1
REDIS_RETRY_ATTEMPTS=5
REDIS_RETRY_DELAY=3000

# Per-service database (each service uses its own DB)
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=<service-specific>
DB_NAME=<service-specific>   # e.g. auth_db, user_db, order_db, inventory_db, admin_db
```

---

### 2.9 Sequence Diagram — User Places Order

```
Client          Gateway         Order Svc       Inventory Svc     Redis (Transport)
  │                │                │                │                │
  ├─POST /orders──►│                │                │                │
  │                ├─AUTH_VALIDATE──┤────────────────┤────────────────►│
  │                │◄──{isValid}────┤────────────────┤────────────────┤
  │                ├─ORDER_PROCESS─►│                │                │
  │                │                ├─idempotency────►│ (Redis Cache)  │
  │                │                ├─save Order PENDING              │
  │                │                ├─INVENTORY_RESERVE──────────────►│
  │                │                │                ◄────────────────┤
  │                │                │                ├─check qty in DB│
  │                │                │                ├─deduct qty     │
  │                │                │                ├─store reservation│
  │                │                │◄──{success:true}│               │
  │                │                ├─dummy payment  │                │
  │                │                ├─update Order COMPLETED          │
  │                │◄──Order────────┤                │                │
  │◄──201 Order────┤                │                │                │
```

---

### 2.10 Scalability Considerations

| Concern | Approach |
|---|---|
| Horizontal scaling | Each microservice is stateless; scale instances independently |
| Message routing | Redis pub/sub fan-out; all instances of a service share the same channel |
| Cache invalidation | Time-based (TTL) + event-based (explicit del/set on mutations) |
| Idempotency | Redis-backed key prevents duplicate order processing |
| Saga durability | Saga state in Redis (24h TTL); can be extended for durable outbox pattern |
| Database isolation | Each service has its own PostgreSQL database (bounded context) |
