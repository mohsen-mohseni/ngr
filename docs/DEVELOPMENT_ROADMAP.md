# Development Roadmap

## 0. Status of this first pass

The founder asked Claude to build without running anything locally. Core code for **phases 1–8 is scaffolded in a single pass**: monorepo, backend modules, migrations, frontend pages and Docker setup. It has **not yet been executed**. Expect fixes on the first real run.

### What the founder should verify first (in order)
1. `cp .env.example .env && docker compose up --build`: all containers start and `GET /api/v1/health/ready` returns `ok`.
2. `docker compose exec backend alembic upgrade head` applies cleanly on MySQL 8.
3. `docker compose exec backend python -m app.cli seed` creates the admin, settings, countries and the field taxonomy.
4. `docker compose exec backend pytest` passes.
5. Open `http://localhost/fa` and `/en`: RTL/LTR layout, fonts, language switch.
6. Register, verify via mailpit (`http://localhost:8025`), complete the profile, and buy a service with a **manual payment**. Approve it as admin, then check that the mentor sees the order.
7. Zarinpal in **sandbox** (`ZARINPAL_SANDBOX=true`).
8. Review every **(assumption — pending founder review)** in `DISCOVERY_LOG.md`.

## 1. Phases

| # | Phase | Depends on | Status |
|---|---|---|---|
| 1 | Foundation | – | Scaffolded |
| 2 | Auth and RBAC | 1 | Scaffolded |
| 3 | Public website, i18n, SEO, CMS read side | 1, 2 | Scaffolded |
| 4 | Academic directory | 1, 3 | Scaffolded |
| 5 | Student dashboard | 2, 4 | Scaffolded |
| 6 | Catalog, orders, mentoring | 2, 5 | Scaffolded |
| 7 | Payments and notifications | 6 | Scaffolded |
| 8 | Administration | 2–7 | Scaffolded |
| 9 | Quality and production readiness | 1–8 | To do |
| 10 | Launch and content | 9 | To do (founder-led) |

### Phase 1: Foundation
**Scope:** monorepo, Docker Compose (mysql, backend, frontend, scheduler, mailpit), FastAPI app factory, config, DB session, Alembic, Next.js app with locale routing, health checks, CI skeleton.

**Acceptance:**
- `docker compose up` brings up all services. Health and readiness endpoints return 200.
- An Alembic migration creates the full schema on MySQL 8 (utf8mb4).
- The frontend renders `/fa` (RTL) and `/en` (LTR).
- CI runs lint and tests for both apps.

### Phase 2: Auth and RBAC
**Scope:** register, login, refresh rotation, logout, email verification, password reset and change, roles, guards, CSRF, rate limits, first-admin seed.

**Acceptance:**
- A refresh token reused after rotation is rejected and its token family revoked.
- An unsafe request authenticated by cookie but without `X-CSRF-Token` gets 403.
- Each role can reach only the endpoints in `USER_ROLES.md`. Tests cover a mentor trying to access an unassigned order (403).
- Login is rate-limited after 10 failures in 15 minutes.

### Phase 3: Public website and CMS (read side)
**Scope:** home, about, services, pricing, articles, FAQ, testimonials, contact and free-consultation leads, legal pages, sitemap, robots, metadata, hreflang.

**Acceptance:**
- Every public page is server-rendered (content visible with JS disabled) and has per-locale title, description and alternates.
- `sitemap.xml` includes every published entity in both locales.
- The lead form stores a lead and notifies the admin.

### Phase 4: Academic directory
**Scope:** countries, field taxonomy, universities and departments, professors, positions, programs, search and filters, public detail pages, email gating, CSV import, stale filter.

**Acceptance:**
- Filtering by field includes child fields.
- Positions past their deadline show as closed and are excluded when `open_only=true`.
- An anonymous professor response has `email: null`; a logged-in one returns the email (unless `email_hidden`).
- A CSV dry run reports row and field errors without writing anything. The real run is idempotent: it upserts by slug.

### Phase 5: Student dashboard
**Scope:** profile intake (education, scores, CV), completeness check, saved items, applications (checklist, contacts), document library, notifications UI.

**Acceptance:**
- An order or request with an incomplete profile returns `409 profile_incomplete`, and the UI shows the missing items.
- Applications created from a saved position are pre-filled with university and country, with an optional default checklist.
- Documents can't be downloaded by another student (403) or anonymously (401).

### Phase 6: Catalog, orders and mentoring
**Scope:** services and packages, coupons, direct orders, requests → quote, order items, mentor assignment, message threads, deliver/revision loop, confirm and auto-confirm, reviews, sessions, mentor dashboard.

**Acceptance:**
- A package order expands into one item per package item.
- A delivery beyond `revisions_allowed` returns `409 revision_limit_reached`.
- An auto-confirm job run moves stale `delivered` items to `completed` and notifies the student, exactly once.
- The mentor can't see students without an assigned order.

### Phase 7: Payments and notifications
**Scope:** Zarinpal request/callback/verify, manual transfer and receipt, admin verification and refund, receipts, email templates (fa/en), in-app notifications, scheduler jobs (reminders, expiry).

**Acceptance:**
- A repeated callback doesn't double-mark a payment (idempotent).
- A gateway amount mismatch fails the payment.
- An approved manual payment marks the order paid and auto-assigns the default mentor.
- Every notification event in `PRODUCT_REQUIREMENTS.md` FR-NOT-1 sends email and in-app in the user's locale.

### Phase 8: Administration
**Scope:** stats, users, orders, requests, payments, services, coupons, directory CRUD and import, CMS write side, leads, reviews, settings, media, audit log, deletion requests.

**Acceptance:**
- Every admin write produces an audit row.
- An anonymized user can't log in. Their personal data is replaced, while their orders and payments remain.
- Settings changes such as payment instructions appear on the public site without a redeploy.

### Phase 9: Quality and production readiness
**Scope:**
- Raise test coverage on critical services (target ≥ 80% for auth, orders and payments).
- Playwright E2E tests for journeys J1–J4.
- Security review against `SECURITY.md`.
- Performance: indexes, ISR, image optimization, Lighthouse.
- Production mode of `compose.yaml`, nginx and TLS, backups and a **restore drill**, error tracking, uptime monitoring.

**Acceptance:**
- Lighthouse ≥ 90 (performance, SEO, accessibility) on home, a directory list and an article, in both locales.
- A backup is restored into a fresh environment.
- No high-severity findings remain open.

### Phase 10: Launch (founder-led)
- Brand name and logo. Legal texts. Prices. Zarinpal merchant approval.
- Seed about 100–300 directory records. Write 5–10 Persian articles. Produce the about-page content.
- Decide the hosting location.

## 2. Later backlog (post-MVP, priority order)
1. Phone/OTP verification and SMS reminders (an Iranian SMS provider).
2. Mentor availability with student self-booking, and ICS calendar export.
3. Student-suggested directory records (moderation queue).
4. Dedicated tools: IELTS/TOEFL tracker, interview question bank, cold-email templates.
5. Partial payments or instalments.
6. Reports export (CSV), richer analytics.
7. Multiple mentors with payout tracking.
8. Dark theme.

## 3. Open questions affecting the roadmap
- **Hosting location** (Iran vs abroad) blocks Phase 9 deployment.
- **Zarinpal merchant registration** blocks live payments. Manual payments work without it.
- **Legal texts and prices** block launch, not development.
