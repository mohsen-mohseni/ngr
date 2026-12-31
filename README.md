# ApplyWithMe: Bilingual Academic Consulting Platform

A Persian/English platform for Master's and PhD admissions consulting:
- a public directory of universities, professors, PhD positions and programs;
- services sold as fixed-price items and packages;
- student dashboards for profiles, applications, documents, orders and messages;
- a mentor workspace;
- an admin back office.

> Working brand name "ApplyWithMe" is configurable (pending founder decision). All product decisions and
> open assumptions are in [`docs/DISCOVERY_LOG.md`](docs/DISCOVERY_LOG.md).

## Monorepo layout

| Path | Responsibility |
|---|---|
| `apps/backend/` | FastAPI modular monolith (Python 3.12, SQLAlchemy 2, Alembic, Pydantic 2, MySQL). Modules under `app/modules/*`: auth, profiles, academic, saved, applications, catalog, orders, payments, documents, messaging, sessions, content, leads, notifications, settings, audit, admin. |
| `apps/frontend/` | Next.js (App Router) + TypeScript + Tailwind, with `/fa` (RTL, default) and `/en` routes. Server-rendered public pages for SEO; client dashboards using TanStack Query. |
| `packages/shared/` | Types generated from the backend OpenAPI schema (`scripts/gen-types.sh`) |
| `infrastructure/docker/` | Container init files (MySQL test database) |
| `infrastructure/nginx/` | `dev.conf` (local reverse proxy), `prod.conf` (TLS, security headers, caching) |
| `compose.yaml` | The **only** Compose file: development and production, chosen by `.env` |
| `docs/` | Requirements, features, architecture, database, API, roles, UX, roadmap, security, deployment |
| `scripts/` | `dev-setup.sh` (start dev stack), `gen-types.sh`, `backup.sh` |
| `.github/workflows/` | CI for the backend (ruff, MySQL-backed pytest, image build) and the frontend (lint, types, tests, build) |

Frontend and backend have their own Dockerfiles and can be built and deployed independently.

## Quick start (development)

Requirements: Docker with the Compose plugin.

```bash
cp .env.example .env
docker compose up --build --watch   # builds, migrates and seeds automatically; code changes hot-reload
```

Everything runs in Docker from one file, `compose.yaml`. For production, use the same file and switch `.env`
to its production block (see `.env.example` and [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)):

```bash
docker compose up -d --build
```

| URL | What |
|---|---|
| http://localhost | Website (via nginx): `/fa`, `/en`, and `/api` |
| http://localhost:8000/api/docs | Interactive API docs |
| http://localhost:8025 | Mailpit (captured emails: verification, notifications) |

Log in with `FIRST_ADMIN_EMAIL` / `FIRST_ADMIN_PASSWORD` from `.env`. The seed creates:
- the admin user, who also has the mentor role and is the default mentor;
- countries and the research-field taxonomy;
- placeholder legal pages;
- sample services and packages, **inactive and unpriced**. Set prices in Admin → Services, then activate them.

## Common commands

```bash
docker compose exec backend pytest                                  # backend tests
docker compose exec backend alembic revision --autogenerate -m "…"  # new migration (review it!)
docker compose exec backend alembic upgrade head
docker compose exec backend python -m app.jobs all                  # run scheduled jobs once
docker compose exec frontend npm test
```

Backend tests use SQLite inside the container by default. Set `TEST_DATABASE_URL` to the `app_test` MySQL database
(created by `infrastructure/docker/mysql`) to also cover FULLTEXT search.

## Before launch: open items for the founder
- Hosting location (inside Iran vs abroad): affects Zarinpal reachability and access for users in Iran.
- Zarinpal merchant registration, and the bank details for manual and EUR payments (Admin → Settings).
- Final legal texts: terms, privacy, refund policy (Admin → Pages).
- Prices and final service descriptions; the brand name and logo.
- SMTP provider for transactional email.

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for production setup, TLS, backups and monitoring.
