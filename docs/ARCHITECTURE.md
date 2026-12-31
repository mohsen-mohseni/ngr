# Architecture

## 1. Overview

A **modular monolith**. One FastAPI backend, one Next.js frontend and one MySQL database, deployed together with Docker Compose on a single VPS. The two applications are independent: each has its own Dockerfile and its own build and deploy pipeline, and they talk only over the REST API.

```mermaid
flowchart LR
  U[Browser] -->|HTTPS| N[nginx<br/>TLS, routing, static media]
  N -->|/api/*| B[FastAPI backend<br/>uvicorn]
  N -->|/media/*| M[(media volume<br/>public images)]
  N -->|everything else| F[Next.js server<br/>SSR / RSC]
  F -->|server-side fetch<br/>API_INTERNAL_URL| B
  B --> DB[(MySQL 8)]
  B --> UP[(uploads volume<br/>private documents)]
  B --> M
  B -->|SMTP| E[Mail server]
  B -->|HTTPS| Z[Zarinpal API]
  S[scheduler<br/>python -m app.jobs] --> DB
  S -->|SMTP| E
```

| Component | Responsibility |
|---|---|
| **nginx** | TLS termination. Routes `/api` to the backend, `/media` to static files and the rest to Next.js. Gzip, security headers, upload size limit |
| **Next.js frontend** | Public SEO pages (server-rendered), the student, mentor and admin dashboards (client-side), i18n and RTL |
| **FastAPI backend** | All business logic, auth, validation, persistence, file storage, email, payment integration |
| **scheduler** | The same backend image, running `python -m app.jobs` in a loop for periodic jobs |
| **MySQL 8** | The only datastore: relational data, FULLTEXT search |
| **uploads volume** | Private student documents. Never served directly by nginx |
| **media volume** | Public images (article covers, logos), served by nginx |
| **mailpit** (dev only) | Catches outgoing email for local testing |

## 2. Monorepo layout

```
project-root/
├── apps/
│   ├── backend/               FastAPI app, Alembic, tests, Dockerfile
│   └── frontend/              Next.js app, messages (fa/en), tests, Dockerfile
├── packages/
│   └── shared/                TypeScript types generated from the backend OpenAPI schema
├── infrastructure/
│   ├── docker/                Shared Docker assets (MySQL config, entrypoints)
│   └── nginx/                 nginx configs (dev, prod)
├── docs/                      Product, architecture and operations documents
├── scripts/                   dev-setup.sh, gen-types.sh, backup.sh
├── .github/workflows/         CI pipelines (backend, frontend)
├── .env.example
├── compose.yaml               The single Compose file (dev and prod, chosen by .env)
└── README.md
```

`packages/shared` holds only generated types (`openapi-typescript`), so frontend types can't drift from the API. No business logic is shared across languages.

## 3. Backend architecture

### 3.1 Stack
Python 3.12, FastAPI, Pydantic v2 and pydantic-settings, SQLAlchemy 2.x (**sync** ORM, PyMySQL driver), Alembic, PyJWT, bcrypt, httpx (Zarinpal), and pytest.

**Why sync SQLAlchemy:** FastAPI runs sync endpoints in a threadpool. That's more than enough at the expected scale, and it avoids async-driver edge cases and keeps the code simple.

### 3.2 Module layout
```
app/
├── main.py                 app factory, middleware, router registration, exception handlers
├── core/                   config, database (engine/session), security (JWT, hashing, CSRF),
│                           deps (current user, role guards), errors, pagination, i18n, email, storage, rate limit
├── modules/
│   ├── auth/               register, login, refresh, verification, password reset
│   ├── users/              users, roles, student profile, educations, test scores
│   ├── catalog/            services, packages (package items), coupons
│   ├── orders/             orders, order items, service requests, reviews
│   ├── payments/           payments, Zarinpal client, manual verification
│   ├── messaging/          order message threads
│   ├── documents/          private file upload and download
│   ├── sessions/           mentoring sessions
│   ├── academic/           countries, research fields, universities, departments, professors, positions, programs, import
│   ├── applications/       student applications, checklist, supervisor contacts
│   ├── saved/              shortlist
│   ├── content/            articles, pages, FAQ, testimonials, media
│   ├── leads/              contact and free consultation
│   ├── notifications/      in-app notifications and email dispatch
│   ├── settings/           site settings (key/value)
│   ├── audit/              audit log
│   └── admin/              stats and admin-only composite endpoints
├── jobs/                   periodic jobs (python -m app.jobs)
└── cli.py                  seed and admin commands (python -m app.cli seed)
```
Each module has `models.py`, `schemas.py`, `service.py` and `router.py`. Larger modules split routers by audience: `router_public.py`, `router_student.py`, `router_admin.py`.

### 3.3 Layering rules
```
router (HTTP: parse, auth deps, status codes)
   → service (business rules, authorization by ownership, transactions)
      → models (SQLAlchemy ORM) / core helpers (storage, email, payment client)
```
- Routers contain no business logic and no queries beyond trivial lookups.
- Services receive a `Session` and the acting `User` and raise domain errors (`NotFound`, `Forbidden`, `Conflict`, `ValidationFailed`) from `core/errors`.
- Cross-module calls go through the other module's **service** functions, never its router.
- **Dependency injection** uses FastAPI `Depends`: `get_db`, `get_current_user`, `get_optional_user`, `require_roles(...)`, `get_settings`.

### 3.4 Transactions
- One SQLAlchemy session per request (`get_db`). The service commits at the end of a successful unit of work, and any exception rolls back.
- Side effects that must not run on rollback, such as email, are queued with `BackgroundTasks` after the commit.
- Payment verification uses `SELECT ... FOR UPDATE` on the payment row, so a repeated callback can't double-apply the payment.

### 3.5 Errors
Every error uses the same envelope (see `API_SPECIFICATION.md` §1.4):
```json
{ "error": { "code": "not_found", "message": "…localized…", "details": null } }
```
Pydantic `RequestValidationError` and `HTTPException` are mapped into this envelope. Unhandled exceptions return `500 internal_error` and are logged with a request id.

### 3.6 Search
MySQL `FULLTEXT` indexes on professors (`full_name`, `bio`), positions (`title`, `description`) and programs (`name`, `description`), queried with `MATCH … AGAINST` in boolean mode. A `LIKE` fallback is used when the dialect isn't MySQL, such as SQLite in unit tests.

### 3.7 Background and periodic work
- **Request-scoped:** FastAPI `BackgroundTasks` (sending email).
- **Periodic:** the `scheduler` container runs `python -m app.jobs loop`, which runs each job on its interval:

| Job | Interval | Purpose |
|---|---|---|
| `session_reminders` | 15 min | Notify 24 h before a session (once) |
| `auto_confirm_items` | 1 h | `delivered` items older than `auto_confirm_days` → `completed` |
| `expire_orders` | 1 h | Cancel unpaid orders past `order_expiry_hours` |
| `expire_packages` | daily | Close items of packages past their validity |

All jobs are idempotent and safe to re-run.

## 4. Frontend architecture

### 4.1 Stack and choices
| Concern | Choice | Trade-off |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | SSR/RSC gives SEO for the public directory and articles. Costs a Node server at runtime, compared with a static Vite SPA |
| Styling | Tailwind CSS with logical properties (`ms-`, `pe-`, `start-`) | One codebase for RTL and LTR without mirrored stylesheets |
| i18n | next-intl, messages in `messages/fa.json` and `messages/en.json` | Native App Router support, ICU plurals and number/date formatting |
| Server data (dashboards) | TanStack Query | Caching, invalidation, optimistic updates |
| Forms | react-hook-form + zod | Typed validation, with error messages translated through i18n keys |
| UI primitives | Own components on Radix primitives (dialog, dropdown, tabs) | Accessible and unstyled, which avoids fighting a design library's LTR assumptions |

### 4.2 Rendering strategy
- **Public pages** (`/[locale]/...`) are React Server Components. They fetch from the backend server-side via `API_INTERNAL_URL`, use `revalidate` (ISR, for example 300 s for directory and articles), and set `generateMetadata` for SEO plus `hreflang` alternates.
- **Dashboards** (`/[locale]/dashboard`, `/mentor`, `/admin`) are client components behind an auth guard. They call `/api/v1` on the same origin with cookies and the `X-CSRF-Token` header through TanStack Query.
- **Auth state:** `GET /auth/me` runs on load. A single `401` triggers one `POST /auth/refresh` and a retry, then redirects to login.
- `middleware.ts` handles locale detection and redirect (`/` → `/fa`). Route protection is a UX convenience only; the backend enforces all access.

### 4.3 i18n and RTL
- `<html lang dir>` is set from the locale (`fa` → `rtl`, `en` → `ltr`).
- Fonts: Vazirmatn (fa) and Inter (en), via `next/font`, self-hosted.
- Dates: Jalali (`Intl.DateTimeFormat('fa-IR-u-ca-persian')`) in fa, Gregorian in en.
- Numbers: Persian digits in fa through `Intl.NumberFormat('fa-IR')`. IRR is shown as Toman.
- English data (professor names, titles) inside Persian UI is wrapped in `<bdi>` or `dir="auto"`. See `UX_UI_SPECIFICATION.md`.

### 4.4 Folder outline
```
apps/frontend/src/
├── app/[locale]/(public)/…     public pages
├── app/[locale]/(auth)/…       login, register, verify, reset
├── app/[locale]/dashboard/…    student
├── app/[locale]/mentor/…       mentor
├── app/[locale]/admin/…        admin (generic resource list/form driven by config)
├── components/ui|layout|forms|directory|…
├── lib/api (fetch client, query hooks), lib/i18n, lib/format, lib/auth
├── messages/fa.json, en.json
└── middleware.ts
```

## 5. Integration strategy

| Integration | Approach |
|---|---|
| **Zarinpal** | REST v4: `request` → redirect to StartPay → callback `/api/v1/payments/zarinpal/callback` → `verify`. Sandbox via `ZARINPAL_SANDBOX`. Amount checked against the order total. The client is isolated in `payments/zarinpal.py`, so another Iranian gateway can be added behind the same interface |
| **Manual payments** | Receipt stored as a private document. The admin approves or rejects. Instructions come from settings |
| **SMTP email** | `core/email.py` with localized templates (Jinja2), sent in background tasks. Any SMTP provider works; mailpit in dev |
| **File storage** | Local filesystem on Docker volumes: `UPLOAD_DIR` (private, served only via an authorized endpoint) and `MEDIA_DIR` (public). Accessed through a small `Storage` interface, so S3-compatible storage can replace it later without changing callers |
| **Telegram / WhatsApp** | Links only, from settings |

## 6. Deliberately not used

| Not used | Why |
|---|---|
| Microservices | One founder, low traffic. A modular monolith keeps boundaries without the operational cost |
| Redis | No need at this scale: sessions are JWT plus DB refresh tokens, the rate limiter is in-process (single backend instance), and background jobs use BackgroundTasks plus the scheduler. Revisit if more than one backend replica is needed |
| Elasticsearch / Meilisearch | MySQL FULLTEXT covers tens of thousands of records. Revisit if relevance or typo tolerance becomes a product need |
| Celery / message broker | Same reason as Redis |
| Object storage (S3) | A single VPS with volume backups is enough. A storage abstraction allows migration |

Adding any of these requires founder approval (requirement from the brief).

## 7. Testing strategy
- **Backend:** pytest with unit tests (services) and API tests (`TestClient`). Uses a SQLite in-memory fallback locally; CI runs against MySQL 8 for dialect-specific behavior (FULLTEXT, constraints).
- **Frontend:** Vitest and Testing Library for components and utilities (formatting, RTL helpers). Playwright E2E for critical journeys: register → buy → pay (sandbox), manual payment approval, document deliver/confirm, directory search in both locales.
