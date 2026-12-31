# Frontend — ApplyWithMe

Bilingual (Persian/English) Next.js app for the consulting platform. It covers the public marketing site and directory, the student dashboard, the mentor panel and the admin panel. It talks only to the FastAPI backend, following the contract in [`docs/API_SPECIFICATION.md`](../../docs/API_SPECIFICATION.md). Known differences from that contract are listed in [`API_GAPS.md`](./API_GAPS.md).

> **Status:** the code has been written but not yet installed, built or run. Only static checks were done: the translation-key checker and unit-level checks of the date and money helpers. Expect to fix small issues on the first `npm run typecheck`, `npm run lint` and `npm run build`.

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, `output: 'standalone'`), React 19, TypeScript strict |
| Styling | Tailwind CSS v4 with logical utilities (`ms-`, `ps-`, `start-`, `text-start`) so one stylesheet serves RTL and LTR |
| i18n | `next-intl` v4, locales `fa` (default, RTL) and `en`, always prefixed (`/fa/...`, `/en/...`) |
| Data | TanStack Query v5 in client components; `fetch` with ISR in server components |
| Forms | react-hook-form + zod (messages are translation keys from `validation.*`) |
| Fonts | Vazirmatn (fa) and Inter (en) via `next/font` |
| Dates & money | Jalali calendar with Persian digits in `fa`. Amounts arrive in minor units: IRR is shown as **Toman** (÷10) and EUR as euros (÷100). |
| Tests | Vitest + Testing Library (unit), Playwright (smoke e2e) |

## Getting started

```bash
cp .env.example .env.local      # point API_INTERNAL_URL at the backend
npm install
npm run dev                     # http://localhost:3000 → redirects to /fa
```

The backend must be running (see the repo root `compose.yaml`). In the browser all API calls go to `/api/v1/...` on the same origin:

- In dev and in standalone deployments, a Next rewrite proxies `/api/*` to `API_INTERNAL_URL`.
- In production, nginx can route `/api` to the backend directly.

Server components call `API_INTERNAL_URL` themselves.

| Variable | Used for |
| --- | --- |
| `API_INTERNAL_URL` | Backend origin for server-side fetches and the `/api` rewrite. Rewrites are resolved **at build time**, so pass it to `docker build` too (`--build-arg API_INTERNAL_URL=...`). |
| `NEXT_PUBLIC_SITE_URL` | Canonical URLs, hreflang, sitemap and JSON-LD |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | `fa` (default) or `en` |

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (Next + TypeScript rules) |
| `npm test` | Vitest unit tests (`src/**/*.test.ts(x)`) |
| `npm run test:e2e` | Playwright smoke tests against `E2E_BASE_URL` (default `http://localhost:3000`). Set `E2E_START=1` to start `next dev` automatically. Needs a running backend; install browsers once with `npx playwright install`. |

### Docker

The multi-stage `Dockerfile` has these targets:

- `dev`: hot reload, used by `compose.yaml` in development (`docker compose up --watch`).
- `runner`: standalone production image, non-root, with a healthcheck.

```bash
docker build --target runner \
  --build-arg NEXT_PUBLIC_SITE_URL=https://example.com \
  --build-arg API_INTERNAL_URL=http://backend:8000 \
  -t applywithme-frontend .
```

## Project layout

```
messages/            fa.json, en.json — every UI string (natural Persian, not literal translation)
src/
  proxy.ts           Next 16 request proxy: locale routing + redirect anonymous users away from /dashboard, /mentor, /admin
  i18n/              routing (locales, default), navigation helpers, request config (Asia/Tehran time zone)
  app/
    [locale]/
      (public)/      SSR marketing pages + directory (services, pricing, articles, positions, programs, professors, universities, legal, FAQ, contact)
      (auth)/        login, register (terms checkbox), forgot/reset password, verify email
      dashboard/     student area: profile, applications tracker, saved, orders + workspace, requests, sessions, documents, notifications, settings
      mentor/        assigned orders, students, sessions
      admin/         stats, orders, package requests, payments, leads, users, catalog, coupons, directory, CSV import, CMS, reviews, deletion requests, audit log, settings
    sitemap.ts, robots.ts, icon.svg
  components/
    ui/              design-system primitives (Button, Field, Modal, DataTable, Tabs, DateInput with Jalali picker, …)
    layout/          Header, Footer, LanguageSwitcher, AppShell (role-guarded sidebar), NotificationBell, VerifyEmailBanner
    admin/           AdminResource (config-driven CRUD), field types, shared admin helpers, package/department editors
    orders/          order workspace shared by student / mentor / admin (items, messages, documents, sessions, payment)
    …                catalog, content, academic, dashboard, forms
  lib/
    api/             types.ts (mirrors backend schemas), client.ts (browser), server.ts (server-only), endpoints.ts, errors.ts
    format/          dates (Jalali), numbers, money, `localized()` for *_fa / *_en fields
    auth.tsx         AuthProvider / useAuth (GET /auth/me), role helpers
    seo.ts, site.ts, validation.ts, useApiError.ts, hooks.ts
```

## Key behaviour

### Authentication

- The backend sets httpOnly `access_token` and `refresh_token` cookies (refresh scoped to `/api/v1/auth`), plus a readable `csrf_token` cookie.
- `lib/api/client.ts` always sends `credentials: 'include'` and `Accept-Language` (taken from `<html lang>`). On POST, PUT, PATCH and DELETE it also sends `X-CSRF-Token` with the value of the `csrf_token` cookie.
- On a 401 the client calls `POST /auth/refresh` once (concurrent requests share the same refresh) and retries the request once.
- `proxy.ts` can't see the refresh cookie, because of its path. It treats any session cookie, including `csrf_token`, as "probably logged in". Real authorization always happens in the API. Role checks for `/mentor` and `/admin` happen in `AppShell`.

### Errors

- The backend envelope is `{ error: { code, message, details[] } }`.
- Codes are translated from `messages/*/errors` (see `useApiError`).
- Field-level `details` are mapped onto form fields.
- Unknown codes fall back to the server's localized message.

### Language switching

- Pages publish `<link rel="alternate" hreflang>`.
- The switcher follows the alternate link when there is one. Articles have different slugs per language.
- Otherwise it swaps the locale prefix.
- For logged-in users it also saves the preference (`PATCH /auth/me {locale}`), which sets the language of emails and notifications.

### SEO

Public pages are server-rendered with ISR. Each has canonical and hreflang metadata and JSON-LD where relevant (organization, articles, FAQ, job postings for positions). Private areas are `noindex`. `sitemap.ts` builds from `GET /public/sitemap`.

### Email verification

Unverified users see a dashboard banner with a resend button. Buying, sending a package request and paying handle `403 email_not_verified` with a clear message.

### AdminResource

`components/admin/AdminResource.tsx` renders a list, filters, paging and a create/edit/delete modal from a list of field configs. Field types are:

- `text`, `url`, `email`, `password`, `textarea`, `markdown` (with preview)
- `number`, `money` (minor units ↔ Toman/EUR), `date`, `datetime` (Jalali in fa), `checkbox`, `image` (uploads to `/admin/media`)
- `select`, `async-select`, `multiselect`, `custom`

Set `listMode="array"` for the admin endpoints that return plain arrays (countries, research fields, pages, FAQs, deletion requests). Search, filters and paging then happen in the browser.

### Translations

Every key used in `src/` exists in both `messages/fa.json` and `messages/en.json`. When you add UI text, add the key to both files. Keys built at runtime (enums like `enums.orderStatus.<value>`) follow the backend enum values.

## Testing

- `src/lib/format/format.test.ts`: Jalali conversion, date, number and money formatting.
- `src/lib/api/client.test.ts`: CSRF header, Accept-Language, refresh-once-and-retry, shared refresh, error mapping.
- `src/components/layout/LanguageSwitcher.test.tsx`: href computation (prefix swap and hreflang alternates), navigation, and saving the preference.
- `e2e/smoke.spec.ts`:
  - home → services → login
  - default-locale redirect and RTL
  - language switch
  - the protected-route redirect
  - hreflang tags
  - robots and sitemap
