# API gaps and assumptions (frontend ↔ backend)

The frontend was written against `docs/API_SPECIFICATION.md`, then checked field by field against the backend code (`apps/backend/app/modules/*/router.py` and `schemas.py`, `app/core/enums.py`, `app/core/i18n.py`). The backend code is treated as authoritative. `src/lib/api/types.ts` mirrors the backend's response models.

Status legend: **Needs backend**: a change is needed to work fully. **Workaround**: the frontend copes, but a backend change would be cleaner. **Note**: an assumption to confirm.

## Needs backend

Resolved in the backend on 2026-12-31: research-field `sort_order` in admin responses, `professor` filter on `GET /positions`, review context on admin reviews, `POST /admin/deletion-requests/{id}/reject`, and `ielts_min` sent as a number.

2. **View counters are unreliable.** `GET /professors/{slug}`, `/positions/{slug}` and `/programs/{slug}` increment `view_count` on every call. Server-side ISR caching hides most real visits, and the logged-in email lookup counts an extra view. *Fix:* a browser-side `POST /{entity}/{slug}/view` beacon, and no counting on GET.

## Workarounds in place

6. **Admin list shapes are mixed.** `/admin/countries`, `/admin/research-fields`, `/admin/pages`, `/admin/faqs` and `/admin/deletion-requests` return plain arrays. Everything else returns `Page<T>`. `AdminResource` has `listMode="array"` for these and does search, filters and paging in the browser. That is fine at current sizes, but deletion requests are capped at 500 by the backend.
8. **Authenticated file downloads use cookies.** Receipt and document downloads (`/documents/{id}/download`) and the CSV import template (`/admin/import/{entity}/template`) rely on the access-token cookie. The template download goes through `fetch`, so it can refresh an expired session first. Plain `<a href>` document links fail with 401 if the 15-minute access token has expired and no other API call has refreshed it. *Suggestion:* signed, short-lived download URLs, or accept the refresh cookie on download routes.
9. **Admin lists without search.** `/admin/services`, `/admin/coupons`, `/admin/payments`, `/admin/service-requests`, `/admin/reviews`, `/admin/leads` and `/admin/audit-logs` have no `q` parameter, so the search box is hidden on those screens. `PaymentOut` also has no student name or email. Admins open the order to see who paid.
10. **Audit log entity types are hard-coded.** The filter lists the entity types found in the backend's `record()` calls. That list includes the plural `universities`/`professors`/`positions`/`programs` that CSV imports use. If a new type is added it must also be added in `admin/audit-logs/page.tsx`. Alternatively, expose `GET /admin/audit-logs/entity-types`.

## Notes and assumptions

11. **Fixed-amount coupon values are in minor units** of the coupon's currency (rial for IRR, cents for EUR), matching `compute_discount`, which subtracts `value` from minor-unit line totals. The form shows Toman/EUR and converts both ways. Percentage values are plain 1–100.
12. **`Program.tuition_amount` is whole currency units** (e.g. `15000` + `EUR`) and is shown as is, unlike order money, which is in minor units. Please confirm. `tuition_currency` must be a three-letter ISO code.
13. **Quote amounts** (`POST /admin/service-requests/{id}/quote`) are entered in Toman/EUR and sent in minor units.
14. **Lead honeypot.** `LeadForm` renders a hidden `website` input (off-screen and `aria-hidden`) and sends it when filled. The backend silently drops such leads and returns `{id: 0}`, which the UI still shows as success, on purpose.
15. **Field error codes.** Field-level `details[].code`, such as `email_taken`, `last_admin` and the pydantic `string_too_short`, are translated from `messages/*/errors`. Unknown codes fall back to `details[].message`, which for pydantic errors is English.
16. **Session cookie hint.** The request proxy treats the presence of `csrf_token` as "probably logged in", because the refresh cookie is path-scoped to `/api/v1/auth`. The backend sets `csrf_token` with `path=/` and the refresh-token lifetime, which is what this relies on.
17. **Rewrites are baked in at build time.** The `/api` rewrite destination comes from `API_INTERNAL_URL` when `next build` runs. The Dockerfile accepts it as a build arg (default `http://backend:8000`).

## Resolved since the spec draft

These were open questions against the spec. The backend now covers them and the frontend uses them:

- `UniversityDetail.departments` (with `website_url`). Shown on the university page and editable in admin via `/admin/universities/{id}/departments` and `/admin/departments/{id}`.
- `ServiceRequestOut.student`, `AdminOrderOut.admin_note`, `OrderOut.service_request_id`, `OrderItemOut.package_service_id`, `PaymentOut.order_number`, `ServiceSummary.validity_days`.
- `GET /admin/stats` (`TopEntry {id, name, count}`), `/admin/settings` (`SettingsIn`, including `terms_version`), `/admin/import/{entity}` (`dry_run` query flag, `ImportResult.dry_run`).
- Register requires `accept_terms: true`. Unverified users get `403 email_not_verified` on orders, requests and payments, and the UI handles it.
- Nullable fields corrected to match the backend: `ServiceSummary.summary_*`, `ServiceDetail.description_*`/`deliverables_*`, `ArticleSummary.excerpt`/`published_at`/`author_name`, `Application.university_name`, `CouponValidateOut.message`, `PaymentInstructions.instructions_*`.
- Return types corrected: `POST /auth/register` and `/auth/verify-email` return `UserOut` (not `{user}`). Item actions (`confirm`, mentor `PATCH`/`deliver`) return the whole `OrderOut`.
