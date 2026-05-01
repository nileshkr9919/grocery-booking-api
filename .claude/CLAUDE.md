# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Architecture Overview

This is an **Nx monorepo** containing a microservices-based grocery booking system built with **NestJS**, **PostgreSQL**, **Redis**, and **TypeORM**.

### Microservices

The system is split into 6 independent services + 1 API Gateway, each with its own database and NestJS module:

| Service | Purpose |
|---------|---------|
| **grocery-booking-api** | API Gateway—single entry point for all client requests |
| **auth-service** | JWT authentication and token validation |
| **user-service** | User profiles, accounts, and management |
| **order-service** | Order creation, processing, and tracking (uses Saga pattern) |
| **inventory-service** | Product catalog and stock management |
| **cart-service** | Shopping cart operations |
| **admin-service** | Administrative operations and monitoring |

### Shared Libraries

- **libs/shared** — Common DTOs, entities, decorators, and utilities used across services
- **libs/saga-core** — Distributed transaction orchestration using the Saga pattern (order workflows, consistency)

### Communication Patterns

- **Event-driven pub/sub** via Redis for inter-service communication
- **Saga pattern** for managing distributed transactions (especially in order-service)
- **Direct HTTP** for request/response between gateway and services
- **Cache invalidation strategies** (time-based and event-based)

## Common Development Commands

### Building & Running

```bash
# Build all services (production)
npm run build

# Build a specific service
npm run build:auth
npm run build:user
npm run build:order
npm run build:inventory
npm run build:admin
npm run build:cart
npm run build:gateway

# Start all services (development)
npm run start:all

# Start a specific service (with hot reload)
npm run start:auth
npm run start:user
npm run start:order
npm run start:inventory
npm run start:admin
npm run start:cart
npm run start:gateway
```

### Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm test:watch

# Test a specific service
npm test:auth
npm test:user
npm test:order
npm test:inventory
npm test:admin
npm test:cart
npm test:gateway

# Test saga-core (distributed transactions)
npm run test:saga
npm run test:saga:watch

# Generate coverage report (saga-core)
npm run coverage:saga
npm run coverage:open
```

### Code Quality

```bash
# Format all code
npm run format

# Lint all code
npm lint
```

### Nx Commands (Advanced)

Use Nx directly for finer control:

```bash
# Run a specific target for a project
nx run <project>:<target>

# Run a target across multiple projects
nx run-many --target=build --projects=auth-service,user-service

# Run only affected projects (after git changes)
nx affected --target=test

# Check task dependencies
nx graph
```

## Development Workflows

### Adding a New Endpoint

1. **Implement in service**: Add controller method and service logic
2. **Update shared DTOs/entities** if needed in `libs/shared`
3. **Test locally**: Run `npm run start:<service>` and `npm test:<service>`
4. **Test integration**: Run `npm run start:all` to test with other services
5. **Update documentation** if API contract changes

### Working with Saga Pattern (Order Service)

The order service uses sagas to handle distributed transactions. When an order is placed:
1. Order-service initiates a saga workflow
2. Sagas coordinate with inventory-service, cart-service, and payment services
3. Compensating transactions (rollback logic) handle failures

**Key files:**
- `apps/order-service/src/app/order/sagas/order.saga.spec.ts` (test logic)
- `libs/saga-core` (core saga orchestration)

### Working with Shared Code

- **DTOs** (Data Transfer Objects): Add to `libs/shared/src/lib/dtos/` for request/response validation
- **Entities** (Database models): Add to `libs/shared/src/lib/entities/` for TypeORM models
- **Decorators**: Custom decorators in `libs/shared/src/lib/decorators/`

After changes to shared, rebuild dependent services:
```bash
nx affected --target=build  # Only builds services that depend on shared
```

## Project Skills & Tools

### Custom Nx Skills

Located in `.github/skills/`, invoke with the `Skill` tool:

- **nx-workspace** — Navigate/explore workspace structure, query projects and dependencies
- **nx-generate** — Create new apps, libs, and generate code (invoke FIRST for scaffolding)
- **nx-run-tasks** — Run Nx tasks (build, lint, test, serve)
- **nx-plugins** — Check Nx plugin best practices
- **nx-import** — Import existing projects
- **link-workspace-packages** — Link packages within the workspace

See `AGENTS.md` for Nx guidelines.

### Repowise Integration

This repository is indexed by Repowise. Use repowise MCP tools (below) before raw file reads—they provide richer context:

- `get_overview()` — Start every task here
- `get_context(targets=[...])` — Before reading/modifying files
- `get_risk(targets=[...])` — Before making changes (especially hotspots)
- `search_codebase(query="...")` — Find code by intent
- `get_why(query="...")` — Understand architectural decisions
- `update_decision_records(action=...)` — Record decisions after code changes
- `get_architecture_diagram(scope=...)` — Visualize structure

## Key Patterns & Conventions

### TypeORM & Entities

- Entities are in `libs/shared/src/lib/entities/`
- Services use TypeORM repositories via `@InjectRepository(Entity)`
- Migrations go in each service's `migrations/` folder

### Authentication

- JWT tokens are issued by auth-service
- Other services validate tokens via auth-service API or local verification
- See auth-service for implementation details

### Error Handling

- Use NestJS exception filters for consistent error responses
- DTOs validate input with class-validator decorators
- Services throw HttpException with appropriate status codes

### Configuration

- Use `@nestjs/config` for environment variables
- .env files for development, CI/CD pipeline handles production secrets

## Debugging Tips

1. **Enable Pino logging**: Services use `nestjs-pino` for structured logs
2. **Docker Compose**: Use `docker-compose` for local database/Redis setup
3. **Swagger docs**: Each service has `/api` endpoint with OpenAPI schema
4. **Task dependencies**: Use `nx graph` to visualize service dependencies

---

<!-- REPOWISE:START — Do not edit below this line. Auto-generated by Repowise. -->
## IMPORTANT: Codebase Intelligence Instructions for grocery-booking-api

> **CRITICAL**: This repository is indexed by [Repowise](https://repowise.dev).
> You MUST use the repowise MCP tools below instead of reading raw source files.
> They deliver richer context — documentation, ownership, history, decisions —
> in a single call. Raw `read_file` calls are a last resort only.

Last indexed: 2026-04-05
### Entry Points
- `apps/admin-service/src/main.ts`
- `apps/auth-service/src/main.ts`
- `apps/grocery-booking-api/src/main.ts`
- `apps/inventory-service/src/main.ts`
- `apps/order-service/src/main.ts`
- `apps/user-service/src/main.ts`
- `libs/shared/src/index.ts`
- `libs/shared/src/lib/decorators/index.ts`
- `libs/shared/src/lib/dtos/index.ts`
- `libs/shared/src/lib/entities/index.ts`
### Tech Stack
**Languages:** Node.js, TypeScript
**Frameworks:** NestJS
**Databases:** TypeORM
**Infra:** Docker, Docker Compose### Hotspots (High Churn)
| File | Churn | 90d Commits | Owner |
|------|-------|-------------|-------|
| `apps/user-service/src/main.ts` | 99.2th %ile | 1 | Nilesh Kumar |
| `apps/user-service/src/app/user/user.module.ts` | 98.4th %ile | 1 | Nilesh Kumar |
| `apps/user-service/src/app/user/user.controller.ts` | 97.6th %ile | 1 | Nilesh Kumar |
| `apps/order-service/src/app/order/sagas/order.saga.spec.ts` | 96.8th %ile | 1 | Nilesh Kumar |
| `apps/order-service/src/app/order/order.service.ts` | 96.0th %ile | 1 | Nilesh Kumar |

### Repowise MCP Tools

This project has a Repowise MCP server configured. **ALWAYS use these tools before reading source files** — they provide documentation, ownership, architectural decisions, and risk signals in a single call.

**MANDATORY workflow:**

1. **ALWAYS start with `get_overview()`** on any new task to orient yourself.
2. **MUST call `get_context(targets=["path/to/file.py"])`** before reading or editing any file — faster and richer than reading source directly.
3. **MUST call `get_risk(targets=["path/to/file.py"])`** before making changes — especially for hotspot files.
4. Don't know where something lives? Call `search_codebase(query="authentication flow")` — prefer over grep/find.
5. Need to understand why code is structured a certain way? **MUST call `get_why(query="why JWT over sessions")`** before any architectural change.
6. **After completing any code changes**, **MUST call `update_decision_records(action="list")`** to review existing decisions, then:
   - Call `update_decision_records(action="create", title="...", decision="...", rationale="...", affected_files=[...])` to record any new architectural decisions you made.
   - Call `update_decision_records(action="update", decision_id="...", ...)` to update existing decisions affected by your changes.
   - Call `update_decision_records(action="update_status", decision_id="...", status="deprecated")` if your changes invalidate an existing decision.
   **This is not optional** — keeping decision records current is a required part of every coding task.
7. Need to understand how two modules connect? Call `get_dependency_path(source="src/auth", target="src/db")`.
8. Before cleanup tasks, call `get_dead_code()` to find confirmed unused code.
9. For documentation or diagrams, call `get_architecture_diagram(scope="src/auth")`.

| Tool | WHEN you MUST use it |
|------|----------------------|
| `get_overview()` | **FIRST call on every new task** |
| `get_context(targets=[...])` | **Before reading or modifying any file** |
| `get_risk(targets=[...])` | Before changing files — REQUIRED for hotspots |
| `get_why(query="...")` | Before architectural changes — REQUIRED |
| `update_decision_records(action=...)` | **After every coding task** — record and update decisions |
| `search_codebase(query="...")` | When locating code — prefer over grep/find |
| `get_dependency_path(source=..., target=...)` | When tracing module connections |
| `get_dead_code()` | Before any cleanup or removal |
| `get_architecture_diagram(scope=...)` | For visual structure or documentation |

### Codebase Conventions
**Commands:**
- Format: `npm run format`

<!-- REPOWISE:END -->
