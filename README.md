# Notification Preferences Service

Сервис управления предпочтениями уведомлений — единый источник правды для решения «можно ли отправить уведомление конкретному пользователю».

## Quick Start

### Prerequisites

- Node.js ≥ 20
- Docker (for PostgreSQL)

### Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Create .env from template
cp .env.example .env

# 3. Start PostgreSQL via Docker (port 5433 to avoid conflicts)
docker compose up -d postgres

# 4. Start the dev server (runs migrations and seeds automatically)
npm run dev

# Service is available at http://localhost:3000
```

### Full Docker (app + DB)

```bash
docker compose up --build
# Service is available at http://localhost:3000
```

## Running Tests

```bash
# Make sure PostgreSQL is running (docker compose up -d postgres)
# The test database (notifications_test) is created automatically by Docker

# Run all tests
DATABASE_URL=postgres://postgres:postgres@localhost:5433/notifications_test npm test

# Run only unit tests (no DB required)
npm run test:unit

# Run only integration tests (requires DB)
DATABASE_URL=postgres://postgres:postgres@localhost:5433/notifications_test npm run test:integration
```

## API

### 1. Get User Preferences

```
GET /users/:id/preferences
```

Returns a merged view of defaults + user overrides + quiet hours.

**Response:**
```json
{
  "userId": "user-1",
  "preferences": [
    { "notificationType": "transactional", "channel": "email", "enabled": true, "source": "default" },
    { "notificationType": "marketing", "channel": "email", "enabled": false, "source": "user" }
  ],
  "quietHours": {
    "startTime": "22:00",
    "endTime": "08:00",
    "timezone": "Europe/Moscow"
  }
}
```

### 2. Update User Preferences

```
POST /users/:id/preferences
```

Idempotent upsert. Supports partial updates.

**Request:**
```json
{
  "preferences": [
    { "notificationType": "marketing", "channel": "email", "enabled": false }
  ],
  "quietHours": {
    "startTime": "22:00",
    "endTime": "08:00",
    "timezone": "Europe/Moscow"
  }
}
```

Send `"quietHours": null` to remove quiet hours.

### 3. Evaluate Notification

```
POST /evaluate
```

**Request:**
```json
{
  "userId": "user-1",
  "notificationType": "marketing",
  "channel": "sms",
  "region": "EU",
  "datetime": "2026-05-21T21:30:00Z"
}
```

**Response:**
```json
{
  "decision": "deny",
  "reason": "blocked_by_global_policy"
}
```

### Health Check

```
GET /health
```

## Architecture

```
src/
├── config/              # Environment configuration
├── domain/
│   ├── types.ts         # NotificationType, Channel, Region (string literal unions)
│   ├── models.ts        # Domain entities and DTOs
│   └── services/
│       ├── preference.service.ts   # CRUD: merge defaults + user overrides
│       └── evaluation.service.ts   # 4-step evaluation pipeline
├── infrastructure/
│   ├── logger.ts        # Pino structured logging
│   ├── database/
│   │   ├── connection.ts
│   │   ├── migrations/  # Knex migrations
│   │   └── seeds/       # Default preferences seed
│   └── repositories/    # Data access layer (one per table)
├── api/
│   ├── routes/          # Express route handlers
│   ├── middleware/       # Error handling, request logging
│   └── validators/      # Zod request validation schemas
├── app.ts               # Express app factory (DI of db + logger)
└── server.ts            # Entry point: migrations, seeds, startup
```

### Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **3-layer architecture** (API → Domain → Infrastructure) | Clean separation of concerns; domain logic is framework-agnostic |
| **Dependency Injection** via `createApp(db, logger)` | Testable without mocking modules; swap DB for tests easily |
| **`ON CONFLICT ... DO UPDATE`** for all writes | Guarantees idempotency at the database level |
| **Global policies as deny-list** | Presence of a record = blocked; no record = allowed. Simple and auditable |
| **Transactional notifications bypass quiet hours** | Business rule: critical notifications must always reach the user |
| **Luxon for timezone handling** | Reliable IANA timezone support for quiet hours evaluation |
| **Zod for validation** | Schema-first validation with automatic TypeScript type inference |

### Evaluation Priority Chain

1. **Global Policy** (highest) — blocks by `(type, channel, region)`
2. **Quiet Hours** — blocks non-transactional during user's quiet hours
3. **User Preference** — explicit user override
4. **Default Preference** — system-wide fallback

## What I'd Add for Production

- **Rate limiting** — protect the evaluate endpoint from abuse
- **Caching** — Redis cache for global policies and default preferences (rarely change)
- **Prometheus metrics** — `evaluation_total{decision, reason}`, `preference_updates_total`, `http_request_duration_seconds`
- **OpenTelemetry tracing** — distributed tracing across microservices
- **Audit log table** — track who changed what and when
- **Admin API** — CRUD for default preferences and global policies
- **Batch evaluation endpoint** — evaluate multiple notifications in one call
- **Event sourcing** — publish preference change events for downstream consumers
- **Database connection pooling** — PgBouncer for production scale
- **CI/CD pipeline** — automated tests, linting, type checking on every PR
- **API versioning** — `/v1/` prefix for future backward compatibility
- **Graceful degradation** — fallback to defaults if DB is unavailable
