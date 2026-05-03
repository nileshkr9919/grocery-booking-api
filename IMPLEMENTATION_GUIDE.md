# Production-Scale Grocery System - Implementation Guide

## Completed Phases

### Phase 1A ✅ - Shared Library Core Redesign
**Status:** COMMITTED | **Branch:** refactor
**Commit:** cb6f0dd

**Deliverables:**
- Fixed critical bugs:
  - `Order.totalAmount` missing → Added 9 new columns (subtotal, discount, tax, delivery, total, currency, idempotency, cancellation reason, delivery dates, payment/coupon refs)
  - `OrderItem.price` always 0 → Replaced with unitPrice, mrp, totalPrice + denormalized product snapshot
  - `OrderStatus` enum incomplete → Expanded from 6 to 12 statuses

- **Files Modified:**
  - `libs/shared/src/lib/entities/order.entity.ts` — Complete rewrite with soft delete + OCC
  - `libs/shared/src/lib/enums/order-status.enum.ts` — 12 statuses
  - `libs/shared/src/lib/enums/order-item-status.enum.ts` — NEW
  - `libs/shared/src/lib/interfaces/order-saga-data.interface.ts` — Added ReservedItem interface
  - `libs/shared/src/lib/dtos/order.dto.ts` — Updated DTOs with new fields
  - `libs/shared/src/lib/constants/notification.constants.ts` — NEW (channels + DLQ)
  - `libs/shared/src/lib/redis/redis.service.ts` — Added publish() method

**Database Impact:**
- orders: +9 columns, unique idempotencyKey index, soft delete, version
- order_items: +7 columns, status enum, productName/image snapshot

---

### Phase 1B ✅ - Auth Service Entity Redesign
**Status:** COMMITTED | **Branch:** refactor
**Commit:** 0995da8

**Deliverables:**
- **User Entity Enhanced:** firstName, lastName, phone (unique nullable), isVerified, isActive, loyaltyPoints, loyaltyTier enum, lastLoginAt, soft delete, version

- **New Entities:**
  - `Address` — Multiple addresses per user (HOME|WORK|OTHER type), soft deletes
  - `Session` — Immutable tokenHash-based sessions, no updatedAt
  - `OtpRecord` — Immutable bcrypt-hashed OTP records (phone/email/password-reset), no updatedAt
  - `UserLoyaltyTier` enum (BRONZE|SILVER|GOLD|PLATINUM)

- **Files Created/Modified:**
  - `apps/auth-service/src/app/user/user.entity.ts` — Rewritten with new fields + relationships
  - `apps/auth-service/src/app/user/user-loyalty-tier.enum.ts` — NEW
  - `apps/auth-service/src/app/user/address.entity.ts` — NEW
  - `apps/auth-service/src/app/user/session.entity.ts` — NEW (immutable)
  - `apps/auth-service/src/app/user/otp-record.entity.ts` — NEW (immutable)
  - `apps/auth-service/src/app/auth/auth.module.ts` — Updated to register all entities

**Database Impact:**
- users: +7 columns (firstName, lastName, phone unique, isVerified, isActive, loyaltyPoints, loyaltyTier, lastLoginAt), soft delete, version
- addresses: NEW table (5K rows per 1M users estimate)
- sessions: NEW table (immutable, indexes on userId + expiresAt)
- otp_records: NEW table (immutable, indexes on userId + expiresAt)

---

### Phase 1C ✅ - Catalog Service Entity Redesign
**Status:** COMMITTED | **Branch:** refactor
**Commit:** da74cf0

**Deliverables:**
- **9 New Entities:** Vendor, Category (self-referential), Brand, ProductImage, ProductVariant, InventoryReservation, InventoryAudit (immutable), RatingReview, SearchIndex

- **Files Created:**
  - `apps/catalog-service/src/app/catalog/entities/vendor.entity.ts` — Multi-vendor support
  - `apps/catalog-service/src/app/catalog/entities/category.entity.ts` — Hierarchical taxonomy
  - `apps/catalog-service/src/app/catalog/entities/brand.entity.ts` — Brand management
  - `apps/catalog-service/src/app/catalog/entities/product-image.entity.ts` — Multiple images per product
  - `apps/catalog-service/src/app/catalog/entities/product-variant.entity.ts` — Multi-variant support
  - `apps/catalog-service/src/app/catalog/entities/inventory-reservation.entity.ts` — Saga integration (15-min expiry)
  - `apps/catalog-service/src/app/catalog/entities/inventory-audit.entity.ts` — Immutable append-only
  - `apps/catalog-service/src/app/catalog/entities/rating-review.entity.ts` — User reviews
  - `apps/catalog-service/src/app/catalog/entities/search-index.entity.ts` — PostgreSQL FTS prep

- **Files Modified:**
  - `apps/catalog-service/src/app/catalog/entities/product.entity.ts` — +10 new columns (vendor, category, brand FK, slug, SKU, weight, isApproved, ratings, softdelete)
  - `apps/catalog-service/src/app/catalog/entities/inventory-item.entity.ts` — +2 new columns (totalQuantity, damagedQuantity, lowStockThreshold)

**Database Impact:**
- 9 new tables (vendors, categories, brands, product_images, product_variants, inventory_reservations, inventory_audit, rating_reviews, search_index)
- products: +10 columns, soft delete
- inventory_items: +2 columns, createdAt

---

### Phase 1D ✅ - Order Service Entity Redesign
**Status:** COMMITTED | **Branch:** refactor
**Commit:** efbe9fd

**Deliverables:**
- **8 New Entities:** OrderDeliveryAddress (snapshot), OrderEvent (event sourcing), Delivery (carrier tracking), Return, ReturnItem, Refund, Coupon, OrderCoupon

- **Files Created:**
  - `apps/order-service/src/app/order/entities/order-delivery-address.entity.ts` — Address snapshot at order time
  - `apps/order-service/src/app/order/entities/order-event.entity.ts` — Append-only event log (fromStatus → toStatus)
  - `apps/order-service/src/app/order/entities/delivery.entity.ts` — Logistics (carrier, tracking, history jsonb)
  - `apps/order-service/src/app/order/entities/return.entity.ts` — Return lifecycle (6 statuses)
  - `apps/order-service/src/app/order/entities/return-item.entity.ts` — Per-item returns (condition: GOOD|DAMAGED|MISSING)
  - `apps/order-service/src/app/order/entities/refund.entity.ts` — Refund tracking (method, status, transactionId)
  - `apps/order-service/src/app/order/entities/coupon.entity.ts` — Coupon management (type, limits, validity)
  - `apps/order-service/src/app/order/entities/order-coupon.entity.ts` — Audit trail of applied coupons

- **Files Modified:**
  - `apps/order-service/src/app/order/order.module.ts` — Registered all new entities

**Database Impact:**
- 8 new tables (order_delivery_addresses, order_events, deliveries, returns, return_items, refunds, coupons, order_coupons)
- order_events: append-only log (can grow large)

---

### Phase 2 ✅ - Payment Service (SCAFFOLD ONLY)
**Status:** COMMITTED | **Branch:** refactor
**Commit:** a5044fb

**Deliverables:**
- 4 New Entities (ENTITIES ONLY - NOT SCAFFOLDED WITH NX YET):
  - `PaymentMethod` — Vault token architecture (CARD|UPI|NETBANKING|WALLET|COD)
  - `PaymentTransaction` — Status (INITIATED→PENDING→SUCCESS|FAILED|REFUNDED), idempotencyKey, providerTxnId
  - `PaymentAttempt` (immutable) — Retry audit trail
  - `WalletLedger` (immutable append-only) — CREDIT/DEBIT with running balance

**Next Steps:** Use Nx CLI to scaffold (see below)

---

### Phase 3 ✅ - Seller Service (SCAFFOLD ONLY)
**Status:** COMMITTED | **Branch:** refactor  
**Commit:** d5ece52

**Deliverables:**
- 3 New Entities (ENTITIES ONLY - NOT SCAFFOLDED WITH NX YET):
  - `Seller` — Vendor profile (status, rating, totalRevenue, totalOrders, commissionRate)
  - `SellerPayout` — Settlement tracking (grossAmount, commission, netAmount, status)
  - `SellerPolicy` — Return window, returnable flag, COD availability

**Next Steps:** Use Nx CLI to scaffold (see below)

---

## Remaining Phases (To Be Implemented)

### Phase 4: Notification Service (:3007, Redis-only)
### Phase 5: Search Service (:3008, catalog_db read-only, PostgreSQL FTS)
### Phase 6: Gateway Enhancements
### Phase 7: Infrastructure (init-db.sql, docker-compose.yml)
### Phase 8: Metrics Wiring

---

## Nx CLI Commands for Service Scaffolding

### Prerequisites
```bash
npm install  # Install all dependencies first
```

### Phase 2: Payment Service
```bash
npx nx generate @nx/nest:application \
  --name=payment-service \
  --directory=apps \
  --tags="type:service,scope:payment" \
  --interactive=false

# Then replace the entity files with the definitions from phase 2 commits
```

**Entity files to add after scaffolding:**
- `apps/payment-service/src/app/payment/payment-method.entity.ts`
- `apps/payment-service/src/app/payment/payment-transaction.entity.ts`
- `apps/payment-service/src/app/payment/payment-attempt.entity.ts`
- `apps/payment-service/src/app/payment/wallet-ledger.entity.ts`

**Update:**
- `apps/payment-service/src/app/app.module.ts` — Register entities in TypeOrmModule.forRoot and .forFeature

---

### Phase 3: Seller Service
```bash
npx nx generate @nx/nest:application \
  --name=seller-service \
  --directory=apps \
  --tags="type:service,scope:seller" \
  --interactive=false

# Then add entity files
```

**Entity files to add after scaffolding:**
- `apps/seller-service/src/app/seller/seller.entity.ts`
- `apps/seller-service/src/app/seller/seller-payout.entity.ts`
- `apps/seller-service/src/app/seller/seller-policy.entity.ts`

**Update:**
- `apps/seller-service/src/app/app.module.ts` — Register entities

---

### Phase 4: Notification Service
```bash
npx nx generate @nx/nest:application \
  --name=notification-service \
  --directory=apps \
  --tags="type:service,scope:notification" \
  --interactive=false
```

**No database entities (Redis-only)**
- Create `EventListenerService` with ioredis subscriber connection
- Create `NotificationService` with channel handlers (email/SMS/push stubs)
- Create dead-letter queue handler for failed notifications

---

### Phase 5: Search Service
```bash
npx nx generate @nx/nest:application \
  --name=search-service \
  --directory=apps \
  --tags="type:service,scope:search" \
  --interactive=false
```

**Database:** catalog_db (read-only)
**Tasks:**
- Add raw SQL migration to create tsvector on search_index table:
  ```sql
  ALTER TABLE search_index ADD COLUMN IF NOT EXISTS search_vector tsvector;
  CREATE INDEX IF NOT EXISTS idx_search_vector ON search_index USING GIN(search_vector);
  ```
- Create search endpoint: `GET /search?q=&category=&minPrice=&maxPrice=&sort=`
- Create cron job to sync tsvector every 5 minutes

---

### Phase 6: Gateway Enhancements
**Files to update:**
- `apps/grocery-booking-api/src/config/configuration.ts` — Add payment, seller, notification, search service URLs
- `apps/grocery-booking-api/src/app/app.controller.ts` — Add routes for all new services
- `apps/grocery-booking-api/src/app/app.service.ts` — Add circuit breaker pattern

---

### Phase 7: Infrastructure
**Files to modify:**
- `docker-compose.yml` — Add payment-service, seller-service, notification-service, search-service entries; move Grafana from 3005→3010
- `scripts/init-db.sql` — Add `CREATE DATABASE payment_db; CREATE DATABASE seller_db;`

---

### Phase 8: Metrics Wiring
**Update `libs/shared/src/lib/metrics/`:**
- Add: payments_processed_total, notifications_sent_total, notifications_failed_total, search_latency_ms, inventory_low_stock_alerts_total

**Wire in services:**
- order.service.ts: orders created, saga failures
- catalog.service.ts: reservations failed
- payment.service.ts: payments processed
- notification.service.ts: sent/failed

---

## Database Schema Summary

### Databases (5 total)

| Database | Service | Tables | Purpose |
|----------|---------|--------|---------|
| auth_db | auth-service | users, addresses, sessions, otp_records | User authentication & profiles |
| catalog_db | catalog-service | products, vendors, categories, brands, product_images, product_variants, inventory_items, inventory_reservations, inventory_audit, rating_reviews, search_index | Product catalog & inventory |
| order_db | order-service | orders, order_items, order_delivery_addresses, order_events, deliveries, returns, return_items, refunds, coupons, order_coupons | Order lifecycle |
| payment_db | payment-service | payment_methods, payment_transactions, payment_attempts, wallet_ledgers | Payments & wallet |
| seller_db | seller-service | sellers, seller_payouts, seller_policies | Vendor management |

### Microservices (9 total)

| Port | Service | Purpose | Database |
|------|---------|---------|----------|
| 3000 | gateway | API Gateway, routing, rate limiting | - |
| 3001 | auth-service | JWT tokens, user management | auth_db |
| 3002 | catalog-service | Product catalog, inventory | catalog_db |
| 3003 | order-service | Order processing, saga orchestration | order_db |
| 3004 | cart-service | Shopping cart (Redis-only) | - |
| 3005 | payment-service | Payment transactions, wallet | payment_db |
| 3006 | seller-service | Vendor management, payouts | seller_db |
| 3007 | notification-service | Event pub/sub, notifications | - |
| 3008 | search-service | Full-text search (catalog_db read-only) | catalog_db |

---

## Integration Checklist

- [ ] Dependencies installed (`npm install`)
- [ ] Phase 2: Payment Service scaffolded + entities added
- [ ] Phase 3: Seller Service scaffolded + entities added
- [ ] Phase 4: Notification Service scaffolded
- [ ] Phase 5: Search Service scaffolded + FTS migration
- [ ] Phase 6: Gateway updated with new service routes
- [ ] Phase 7: docker-compose.yml updated, init-db.sql extended
- [ ] Phase 8: Metrics wired into all services
- [ ] Database migrations created for all entities
- [ ] Integration tests for cross-service calls
- [ ] Full system test (docker-compose up)

---

## Key Design Patterns Applied

| Pattern | Services | Purpose |
|---------|----------|---------|
| Soft Delete | All main entities | GDPR compliance, data recovery |
| OCC (Optimistic Concurrency) | Order, InventoryItem | Prevent double-booking |
| Event Sourcing | OrderEvent | Full audit trail |
| Immutable Logs | InventoryAudit, PaymentAttempt, WalletLedger, OtpRecord, Session | Tamper-proof |
| Idempotency | Order, PaymentTransaction | Saga-safe retries (unique keys) |
| Denormalization | OrderItem (productName, productImage), WalletLedger (balance) | Fast queries |
| Vault Architecture | PaymentMethod | PCI compliance |
| Pub/Sub | Notification Service | Event-driven |
| Full-Text Search | Search Service | PostgreSQL tsvector + GIN |
| Circuit Breaker | Gateway | Resilience |

