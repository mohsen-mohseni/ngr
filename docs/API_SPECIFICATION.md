# API Specification

Base URL: `/api/v1`. JSON everywhere except file uploads (multipart). Interactive docs are served by FastAPI at `/api/docs` (OpenAPI at `/api/openapi.json`) in non-production environments.

> Status: reflects decisions in `DISCOVERY_LOG.md`. Items marked *(assumption)* there are pending founder review.

---

## 1. Conventions

### 1.1 Authentication
- Login sets three cookies:
  - `access_token`: httpOnly, JWT, 15 min.
  - `refresh_token`: httpOnly, opaque, 30 days, path `/api/v1/auth`.
  - `csrf_token`: readable by JS.
- Unsafe methods (POST/PUT/PATCH/DELETE) authenticated **by cookie** must send header `X-CSRF-Token: <csrf_token cookie value>`.
- Alternatively send `Authorization: Bearer <access_token>`. No CSRF check applies then.
- `401 not_authenticated` when the token is missing or expired. The client then calls `POST /auth/refresh` once and retries.

### 1.2 Language
- `Accept-Language: fa|en` selects the language of human-readable `message` strings. Clients should rely on `code`.

### 1.3 Pagination
Query: `page` (default 1) and `page_size` (default 20, max 100).
```json
{ "items": [...], "total": 123, "page": 1, "page_size": 20 }
```

### 1.4 Errors
```json
{ "error": { "code": "validation_error", "message": "Invalid input", "details": [ { "field": "email", "code": "value_error", "message": "..." } ] } }
```
Common codes:
- `not_authenticated` (401), `forbidden` (403), `not_found` (404), `conflict` (409)
- `validation_error` (422), `rate_limited` (429)
- `email_taken`, `invalid_credentials`, `email_not_verified`, `invalid_token`
- `coupon_invalid`, `order_not_payable`, `payment_failed`, `file_too_large`, `file_type_not_allowed`

### 1.5 Types
- Datetimes are ISO-8601 UTC (`2026-12-18T10:00:00Z`). Dates are `YYYY-MM-DD`.
- Money is an integer in minor units with a currency: `{ "amount": 50000000, "currency": "IRR" }`. IRR's minor unit is the rial (no decimals); EUR's is cents. The UI shows IRR as Toman (÷10).
- `id` is an integer. `slug` is a URL-safe string.

### 1.6 Enums
| Enum | Values |
|------|--------|
| Role | `student`, `mentor`, `admin` |
| DegreeLevel | `bachelor`, `master`, `phd`, `postdoc` |
| ServiceKind | `service`, `package` |
| ServiceCategory | `application_consulting`, `documents`, `phd_admissions`, `language`, `interview`, `academic_email`, `other` |
| Currency | `IRR`, `EUR` |
| OrderStatus | `pending_payment`, `awaiting_verification`, `paid`, `cancelled`, `refunded` |
| OrderItemStatus | `not_started`, `in_progress`, `delivered`, `completed`, `cancelled` |
| ServiceRequestStatus | `submitted`, `quoted`, `rejected`, `cancelled` |
| PaymentMethod | `zarinpal`, `manual_transfer` |
| PaymentStatus | `initiated`, `pending_verification`, `succeeded`, `failed`, `rejected`, `refunded` |
| SessionStatus | `scheduled`, `completed`, `cancelled`, `no_show` |
| DocumentKind | `cv`, `sop`, `research_proposal`, `motivation_letter`, `personal_statement`, `recommendation_letter`, `transcript`, `language_certificate`, `email_draft`, `deliverable`, `receipt`, `other` |
| ApplicationStatus | `researching`, `preparing`, `submitted`, `interview`, `offer`, `rejected`, `accepted`, `declined`, `withdrawn` |
| ContactStatus | `draft`, `sent`, `replied`, `no_reply`, `follow_up` |
| FundingStatus | `fully_funded`, `partially_funded`, `self_funded`, `unknown` |
| FundingType | `salaried`, `scholarship`, `assistantship`, `other` |
| AcademicTitle | `professor`, `associate_professor`, `assistant_professor`, `lecturer`, `researcher`, `other` |
| AcceptingStudents | `yes`, `no`, `unknown` |
| LanguageTest | `ielts`, `toefl`, `duolingo`, `pte`, `gre`, `gmat`, `other` |
| LeadKind | `contact`, `free_consultation` |
| LeadStatus | `new`, `in_progress`, `closed` |
| ArticleStatus | `draft`, `published` |
| Locale | `fa`, `en` |

---

## 2. Shared schemas

```ts
User        { id, email, full_name, phone|null, locale, roles: Role[], email_verified: bool, is_active: bool, created_at }
Money       { amount: int, currency: Currency }
Country     { id, code, slug, name_en, name_fa }
ResearchField { id, slug, name_en, name_fa, parent_id|null, children?: ResearchField[] }
UniversityRef { id, slug, name, name_fa|null, city|null, country: Country }
DepartmentRef { id, name }
ProfessorRef  { id, slug, full_name, title }
```

---

## 3. Auth: `/auth`

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/auth/register` | – | `{email, password(min 8, max 72 bytes), full_name, phone?, locale, accept_terms: true}` | 201 `{user}` (verification email sent; terms acceptance time + version stored) |
| POST | `/auth/login` | – | `{email, password}` | 200 `{user, access_token, token_type:"bearer"}` + cookies |
| POST | `/auth/refresh` | refresh cookie or `{refresh_token}` | – | 200 `{user, access_token}` + rotated cookies |
| POST | `/auth/logout` | – | – | 204, cookies cleared, refresh token revoked |
| POST | `/auth/verify-email` | – | `{token}` | 200 `{user}` |
| POST | `/auth/resend-verification` | user | – | 204 |
| POST | `/auth/forgot-password` | – | `{email}` | 204 (always, to avoid account enumeration) |
| POST | `/auth/reset-password` | – | `{token, password}` | 204 (all refresh tokens revoked) |
| GET | `/auth/me` | user | – | `User` |
| PATCH | `/auth/me` | user | `{full_name?, phone?, locale?}` | `User` |
| POST | `/auth/change-password` | user | `{current_password, new_password}` | 204 |
| POST | `/auth/request-deletion` | user | `{reason?}` | 204 (creates admin task; audit-logged) |

Rate limits:

| Action | Limit |
|---|---|
| Login | 10 per 15 min per IP and per email |
| Forgot password, resend verification | 5 per hour |
| Register | 10 per hour per IP |
| Leads | 5 per hour per IP |

Users with an unverified email can log in and edit their profile. Creating orders, service requests or payments returns 403 `email_not_verified`.

---

## 4. Public: no auth required

### 4.1 Site
| Method | Path | Response |
|---|---|---|
| GET | `/public/settings` | `{brand_name_fa, brand_name_en, contact_email, contact_phone, telegram_url, whatsapp_url, instagram_url, linkedin_url, address_fa, address_en}` |
| GET | `/public/sitemap` | `{articles:[{locale,slug,updated_at}], pages:[...], services:[...], universities:[...], professors:[...], positions:[...], programs:[...]}`, each entry `{slug, updated_at}` |
| POST | `/leads` | body `{kind, name, email, phone?, subject?, message, target_degree?, field_of_study?, preferred_contact?, locale}` → 201 `{id}`. Rate-limited. |

### 4.2 Catalog
```ts
ServiceSummary { id, slug, kind, category, name_fa, name_en, summary_fa, summary_en,
                 price_irr: int|null, price_eur: int|null, requires_request: bool,
                 duration_note_fa|null, duration_note_en|null, revisions_included: int, is_featured, sort_order }
ServiceDetail  ServiceSummary & { description_fa, description_en, deliverables_fa, deliverables_en,
                 seo_title_fa, seo_title_en, seo_description_fa, seo_description_en,
                 package_items: [{ service: ServiceSummary, quantity }] }
```
| GET | `/catalog?kind=&category=` | `ServiceSummary[]` (active only, sorted) |
|---|---|---|
| GET | `/catalog/{slug}` | `ServiceDetail` |

`requires_request = true` (always for packages, optional for services) means the student submits a service request instead of buying directly.

### 4.3 Content
```ts
ArticleSummary { id, locale, slug, title, excerpt, cover_image_url|null, published_at, author_name, reading_minutes }
ArticleDetail  ArticleSummary & { body_markdown, seo_title|null, seo_description|null,
                 translations: [{locale, slug}] }
Page { slug, title_fa, title_en, body_fa, body_en, seo_description_fa, seo_description_en, updated_at }
Faq  { id, category|null, question_fa, question_en, answer_fa, answer_en }
Testimonial { id, display_name, rating, comment, locale, service_name_fa|null, service_name_en|null, created_at }
```
| GET | `/articles?locale=fa&page=&q=` | paginated `ArticleSummary` (published with `published_at <= now`) |
|---|---|---|
| GET | `/articles/{locale}/{slug}` | `ArticleDetail` |
| GET | `/pages/{slug}` | `Page` (slugs: `about`, `terms`, `privacy`, `refund-policy`, ...) |
| GET | `/faqs` | `Faq[]` |
| GET | `/testimonials?locale=` | `Testimonial[]` |

### 4.4 Academic directory
Optional auth: logged-in users additionally receive `email` on professors.

```ts
University { id, slug, name, name_fa|null, country: Country, city|null, website_url|null,
             description|null, note_fa|null, logo_url|null, ranking_note|null,
             professor_count, open_position_count, program_count, last_verified_at|null }
Professor  { id, slug, full_name, title, university: UniversityRef, department: DepartmentRef|null,
             research_fields: ResearchField[], bio|null, note_fa|null, accepting_students,
             profile_url|null, lab_url|null, scholar_url|null, personal_website_url|null,
             email: string|null  /* null when anonymous; key present */, email_hidden: bool,
             source_url|null, last_verified_at|null }
Position   { id, slug, title, degree_level, university: UniversityRef, department: DepartmentRef|null,
             professor: ProfessorRef|null, research_fields: ResearchField[],
             description|null, requirements|null, note_fa|null,
             funding_status, funding_type|null, funding_note|null,
             start_date|null, deadline|null, is_open: bool, apply_url|null,
             source_url|null, last_verified_at|null, created_at }
Program    { id, slug, name, degree_level, university: UniversityRef, department: DepartmentRef|null,
             research_fields: ResearchField[], description|null, note_fa|null,
             language_of_instruction|null, duration_months|null,
             tuition_note|null, tuition_amount|null, tuition_currency|null,
             scholarship_available: bool, intake_note|null, next_deadline|null,
             min_gpa_note|null, ielts_min|null, toefl_min|null, gre_required: bool|null,
             requirements|null, apply_url|null, source_url|null, last_verified_at|null }
```
List endpoints return compact versions: description, requirements and bio are omitted.

| Method | Path | Filters |
|---|---|---|
| GET | `/countries` | – (only countries with at least one published university unless `all=true`) |
| GET | `/research-fields` | – → tree (top level with `children`) |
| GET | `/universities` | `q, country (code), page, page_size` |
| GET | `/universities/{slug}` | – |
| GET | `/professors` | `q, country, university (slug), field (slug, includes children), accepting, page` |
| GET | `/professors/{slug}` | – (increments view counter) |
| GET | `/positions` | `q, country, university, professor (slug), field, funding_status, funding_type, degree_level, open_only (default true), deadline_before, sort (deadline|newest), page` |
| GET | `/positions/{slug}` | – (increments view counter) |
| GET | `/programs` | `q, country, university, field, degree_level, scholarship (bool), max_ielts, sort (deadline|name), page` |
| GET | `/programs/{slug}` | – (increments view counter) |

---

## 5. Student area: role `student`

### 5.1 Profile: `/me`
```ts
StudentProfile { country_of_residence: string|null, city|null, date_of_birth|null, target_degree: DegreeLevel|null,
                 target_countries: string[] /* country codes */, target_intake|null, research_interests|null,
                 career_goals|null, linkedin_url|null, website_url|null, cv_document_id|null,
                 is_complete: bool /* computed: intake minimum met */ }
Education { id, degree_level, institution, country_code|null, field_of_study, gpa|null, gpa_scale|null,
            start_year|null, end_year|null, is_current: bool, thesis_title|null }
TestScore { id, test, overall: string, sub_scores: {[k:string]:string}|null, test_date|null, is_planned: bool }
```
| GET/PUT | `/me/profile` | `StudentProfile` |
|---|---|---|
| GET/POST | `/me/educations` | list / create |
| PUT/DELETE | `/me/educations/{id}` | |
| GET/POST | `/me/test-scores` | |
| PUT/DELETE | `/me/test-scores/{id}` | |

The profile is complete when: country_of_residence, target_degree, at least one target country, research_interests, at least one education, and cv_document_id are set.

### 5.2 Saved items: `/me/saved`
```ts
SavedItem { id, created_at, note|null, professor: Professor(compact)|null, position: Position(compact)|null, program: Program(compact)|null }
```
| GET | `/me/saved?type=professor|position|program` | `SavedItem[]` |
|---|---|---|
| POST | `/me/saved` | `{professor_id? | position_id? | program_id?, note?}` (exactly one id) → `SavedItem` (idempotent) |
| DELETE | `/me/saved/{id}` | 204 |

### 5.3 Applications: `/me/applications`
```ts
Application { id, title, degree_level, status, university_name, country_code|null,
              university: UniversityRef|null, program: {id,slug,name}|null, position: {id,slug,title}|null,
              professor: ProfessorRef|null, deadline|null, submitted_at|null, interview_at|null, decision_at|null,
              funding_status|null, funding_note|null, portal_url|null, notes|null, priority: int (1-3),
              checklist_done: int, checklist_total: int, created_at, updated_at }
ApplicationDetail Application & { checklist: ChecklistItem[], contacts: SupervisorContact[] }
ChecklistItem { id, label, is_done, due_date|null, document_id|null, sort_order }
SupervisorContact { id, professor: ProfessorRef|null, contact_name|null, contact_email|null, channel: "email"|"other",
                    subject|null, body|null, sent_at|null, status: ContactStatus, follow_up_at|null, reply_summary|null }
```
| GET | `/me/applications?status=` | `Application[]` |
|---|---|---|
| POST | `/me/applications` | `{title, degree_level, university_name?, university_id?, program_id?, position_id?, professor_id?, country_code?, deadline?, priority?, notes?, with_default_checklist?: bool}`. If a program, position or university is given, `university_name` and `country_code` are filled in from it. |
| GET/PUT/DELETE | `/me/applications/{id}` | |
| POST | `/me/applications/{id}/checklist` | `{label, due_date?, document_id?}` |
| PATCH/DELETE | `/me/applications/{id}/checklist/{item_id}` | `{label?, is_done?, due_date?, document_id?, sort_order?}` |
| POST | `/me/applications/{id}/contacts` | `SupervisorContact` fields without id |
| PUT/DELETE | `/me/applications/{id}/contacts/{contact_id}` | |

Mentors assigned to the student get read-only access to the student's profile and applications (§6).

### 5.4 Documents: `/documents`
```ts
Document { id, title, kind, original_filename, content_type, size_bytes, owner_id, uploaded_by: {id, full_name},
           order_id|null, order_item_id|null, created_at }
```
| GET | `/documents?order_id=` | own documents (student) / documents of assigned orders (mentor) |
|---|---|---|
| POST | `/documents` (multipart) | `file, title, kind, order_id?, order_item_id?, owner_id?` (mentor uploads on behalf of a student on an assigned order: owner = order's student) |
| GET | `/documents/{id}/download` | file stream (owner, uploader, assigned mentor, admin) |
| DELETE | `/documents/{id}` | uploader only (or admin) |

### 5.5 Orders and requests
```ts
OrderItem { id, service: ServiceSummary, title_fa, title_en, quantity, unit_price: Money, status: OrderItemStatus,
            revisions_allowed, revisions_used, delivered_at|null, completed_at|null, review: {rating, comment}|null }
Order { id, number /* e.g. "AWM-2026-00042" */, status: OrderStatus, currency, subtotal: Money, discount: Money,
        total: Money, coupon_code|null, mentor: {id, full_name}|null, student: {id, full_name, email},
        items: OrderItem[], expires_at|null, paid_at|null, created_at, unread_messages: int }
ServiceRequest { id, service: ServiceSummary, status, message, preferred_currency, quoted_amount: Money|null,
                 admin_note|null, order_id|null, created_at }
```
| POST | `/orders` | `{items:[{service_id, quantity}], currency, coupon_code?}` → `Order` (pending_payment). Only services with `requires_request=false`. Requires a complete profile (`profile_incomplete` 409). |
|---|---|---|
| GET | `/orders` | own orders |
| GET | `/orders/{id}` | student owner / assigned mentor / admin |
| POST | `/orders/{id}/cancel` | student, only while `pending_payment` |
| POST | `/coupons/validate` | `{code, service_ids:int[], currency}` → `{valid, discount: Money, message}` |
| POST | `/service-requests` | `{service_id, message, preferred_currency}` → `ServiceRequest` (requires a complete profile) |
| GET | `/service-requests` | own |
| POST | `/service-requests/{id}/cancel` | |
| POST | `/order-items/{id}/confirm` | student confirms a `delivered` item → `completed` |
| POST | `/order-items/{id}/review` | `{rating 1-5, comment, display_name, allow_publish: bool}` (item `completed`) |

### 5.6 Payments
```ts
Payment { id, order_id, method, status, amount: Money, reference|null, gateway_ref|null, receipt_document_id|null,
          payer_note|null, admin_note|null, paid_at|null, verified_at|null, created_at }
```
| POST | `/orders/{id}/pay/zarinpal` | → `{redirect_url}`. IRR orders only. |
|---|---|---|
| GET | `/payments/zarinpal/callback?Authority=&Status=` | verifies with Zarinpal, then 302 to `{FRONTEND_URL}/{locale}/dashboard/orders/{id}?payment=success|failed` |
| POST | `/orders/{id}/pay/manual` (multipart) | `receipt (file), reference, paid_at, payer_note?` → `Payment` (pending_verification); order → `awaiting_verification` |
| GET | `/payments` | own payments |
| GET | `/public/payment-instructions?currency=` | `{instructions_fa, instructions_en}` (manual transfer instructions from settings) |

### 5.7 Messages: order thread
```ts
Message { id, order_id, sender: {id, full_name, role_hint: "student"|"mentor"|"admin"}, body, attachments: Document[], created_at, is_read: bool }
```
| GET | `/orders/{id}/messages?before_id=&limit=` | newest last; marks read for caller |
|---|---|---|
| POST | `/orders/{id}/messages` | `{body, document_ids?: int[]}` |

### 5.8 Sessions
```ts
MentoringSession { id, order_id, order_item_id|null, title, scheduled_at, duration_minutes, meeting_url|null,
                   status, summary|null /* shared */, private_notes|null /* mentor/admin only */,
                   student: {id, full_name}, mentor: {id, full_name} }
```
| GET | `/sessions?upcoming=true` | caller's sessions (as student or mentor) |
|---|---|---|

### 5.9 Notifications
```ts
Notification { id, type, title, body, link|null, is_read, created_at }
```
`title` and `body` are rendered in the user's locale when the notification is created.
| GET | `/notifications?unread_only=` | paginated |
|---|---|---|
| GET | `/notifications/unread-count` | `{count}` |
| POST | `/notifications/{id}/read` | 204 |
| POST | `/notifications/read-all` | 204 |

---

## 6. Mentor area: role `mentor` (`/mentor`)

| Method | Path | Notes |
|---|---|---|
| GET | `/mentor/dashboard` | `{active_orders, items_in_progress, items_delivered_awaiting_confirmation, upcoming_sessions: MentoringSession[], unread_messages}` |
| GET | `/mentor/orders?status=&item_status=` | orders assigned to caller (paid only) |
| GET | `/mentor/students` | `[{id, full_name, email, active_orders}]` |
| GET | `/mentor/students/{id}` | `{user, profile, educations, test_scores, applications: Application[]}` (only if assigned) |
| PATCH | `/mentor/order-items/{id}` | `{status: in_progress|not_started}` |
| POST | `/mentor/order-items/{id}/deliver` | `{note?, document_ids?: int[]}`. Counts one revision; status → `delivered`; message posted to the thread. 409 `revision_limit_reached` if over the limit. |
| POST | `/mentor/sessions` | `{order_id, order_item_id?, title, scheduled_at, duration_minutes, meeting_url?}` |
| PATCH | `/mentor/sessions/{id}` | `{title?, scheduled_at?, duration_minutes?, meeting_url?, status?, summary?, private_notes?}` |

---

## 7. Admin area: role `admin` (`/admin`)

All list endpoints are paginated and accept `q`. Every write is audit-logged.

| Resource | Endpoints |
|---|---|
| Stats | `GET /admin/stats?from=&to=`: `{users_total, students_total, new_users, orders_paid, revenue: Money[], leads_new, requests_open, payments_pending, conversion_rate, top_professors, top_positions, top_programs, top_services}` |
| Users | `GET /admin/users?role=`, `GET /admin/users/{id}`, `POST /admin/users` `{email, full_name, password, roles}`, `PATCH /admin/users/{id}` `{full_name?, phone?, roles?, is_active?}`, `POST /admin/users/{id}/anonymize` |
| Orders | `GET /admin/orders?status=&mentor_id=`, `GET /admin/orders/{id}`, `PATCH /admin/orders/{id}` `{mentor_id?, status? (cancelled/refunded), admin_note?}` |
| Order items | `PATCH /admin/order-items/{id}` `{status?, revisions_allowed?}` |
| Service requests | `GET /admin/service-requests?status=`, `POST /admin/service-requests/{id}/quote` `{amount, currency, admin_note?}` (creates a pending order and links it), `POST /admin/service-requests/{id}/reject` `{admin_note}` |
| Payments | `GET /admin/payments?status=`, `POST /admin/payments/{id}/approve` `{admin_note?}`, `POST /admin/payments/{id}/reject` `{admin_note}`, `POST /admin/payments/{id}/refund` `{admin_note}` |
| Services | `GET/POST /admin/services`, `GET/PUT/DELETE /admin/services/{id}` (body includes `package_items: [{service_id, quantity}]`) |
| Coupons | `GET/POST /admin/coupons`, `PUT/DELETE /admin/coupons/{id}`: `{code, discount_type: percent|fixed, value, currency|null, max_uses|null, expires_at|null, is_active, service_ids: int[]}` |
| Countries | `GET/POST /admin/countries`, `PUT/DELETE /admin/countries/{id}` |
| Research fields | `GET/POST /admin/research-fields`, `PUT/DELETE /admin/research-fields/{id}` |
| Universities | `GET/POST /admin/universities`, `GET/PUT/DELETE /admin/universities/{id}`, `POST /admin/universities/{id}/departments`, `PUT/DELETE /admin/departments/{id}` |
| Professors | `GET/POST /admin/professors?stale_days=&published=`, `GET/PUT/DELETE /admin/professors/{id}` (`research_field_ids`) |
| Positions | `GET/POST /admin/positions?stale_days=`, `GET/PUT/DELETE /admin/positions/{id}` |
| Programs | `GET/POST /admin/programs?stale_days=`, `GET/PUT/DELETE /admin/programs/{id}` |
| Import | `POST /admin/import/{entity}?dry_run=true` (multipart `file`, entity ∈ universities/professors/positions/programs) → `{created, updated, errors:[{row, field, message}]}`. `GET /admin/import/{entity}/template` → CSV header. |
| Articles | `GET/POST /admin/articles?locale=`, `GET/PUT/DELETE /admin/articles/{id}` |
| Pages | `GET/POST /admin/pages`, `GET/PUT/DELETE /admin/pages/{id}` |
| FAQ | `GET/POST /admin/faqs`, `PUT/DELETE /admin/faqs/{id}` |
| Reviews | `GET /admin/reviews` (includes order id, service titles, student name/email), `PATCH /admin/reviews/{id}` `{is_published, display_name?}` |
| Leads | `GET /admin/leads?kind=&status=`, `PATCH /admin/leads/{id}` `{status, admin_note?}` |
| Settings | `GET /admin/settings`, `PUT /admin/settings` (full settings object incl. `default_mentor_id`, `payment_instructions_irr_fa/en`, `payment_instructions_eur_fa/en`, `order_expiry_hours`, `auto_confirm_days`) |
| Media | `POST /admin/media` (multipart image) → `{url}` (public file) |
| Deletion requests | `GET /admin/deletion-requests`, `POST /admin/deletion-requests/{id}/reject` `{reason?}` |
| Audit | `GET /admin/audit-logs?actor_id=&entity_type=&action=` |

Admin create/update bodies mirror the public schemas plus admin-only fields:
- `is_published`, `source_url`, `last_verified_at`, `email`, `email_hidden`.
- Foreign-key ids: `university_id`, `department_id`, `professor_id`, `country_id`, `research_field_ids`.
- Slugs are auto-generated from the name or title when omitted.

---

## 8. Health
| GET | `/health` | `{status:"ok"}` (liveness) |
|---|---|---|
| GET | `/health/ready` | `{status:"ok", database:"ok"}` (readiness) |
