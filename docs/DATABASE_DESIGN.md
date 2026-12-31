# Database Design

MySQL 8.4, InnoDB, `utf8mb4` / `utf8mb4_unicode_ci`. Schema source of truth: SQLAlchemy models in `apps/backend/app/modules/*/models.py`. Migrations: `apps/backend/alembic/versions/` (initial: `20261218_0001_initial.py`, 43 tables).

> Reflects decisions in `DISCOVERY_LOG.md`. Items marked there as *assumptions* are pending founder review.

## 1. Conventions

| Topic | Rule |
|---|---|
| Primary keys | `id BIGINT AUTO_INCREMENT` (link tables use composite PKs) |
| Timestamps | `created_at`, `updated_at` as naive **UTC** `DATETIME`; the API serializes them with `Z` |
| Enums | Stored as short `VARCHAR`s and validated by the API (`app/core/enums.py`). Adding a value needs no migration. |
| Money | `BIGINT` in minor units plus a `currency` column. IRR is in rials (shown as Toman ÷10); EUR is in cents. |
| Bilingual short content | `*_fa` / `*_en` column pairs (services, taxonomy, countries, pages, FAQ) |
| Bilingual long content | Articles: one row per language, linked by `translation_group` (UUID), so Persian content can be written natively |
| Constraint names | Deterministic naming convention (`pk_`, `uq_`, `ix_`, `fk_`, `ck_`), all under MySQL's 64-character limit |
| Deletion | Business records are never hard-deleted once referenced. Services are deactivated; users are **anonymized** |
| Slugs | Unique, Unicode-aware (Persian article slugs keep Persian letters) |

## 2. Domains and tables

### 2.1 Identity and access
| Table | Purpose / key columns |
|---|---|
| `users` | `email` (unique, lower-cased), `password_hash` (bcrypt), `full_name`, `phone`, `locale`, `is_active`, `email_verified_at`, `last_login_at`, `anonymized_at`, `terms_accepted_at`, `terms_version` |
| `user_roles` | (`user_id`, `role`) PK. Roles: `student`, `mentor`, `admin`. A user can hold several roles. |
| `refresh_tokens` | `token_hash` (SHA-256, unique), `expires_at`, `revoked_at`, `user_agent`, `ip`. Rotated on every refresh; reusing a revoked token revokes them all. |
| `one_time_tokens` | Email-verification and password-reset tokens (hashed, single use, expiring) |
| `deletion_requests` | User-initiated account deletion; the admin completes it by anonymizing the user |

### 2.2 Student profile
| Table | Purpose |
|---|---|
| `student_profiles` | 1:1 with `users` (PK = `user_id`): residence, target degree, `target_countries` (JSON list of ISO codes), research interests, `cv_document_id` → `documents` |
| `educations` | Education history (degree, institution, field, GPA as text plus its scale, years) |
| `test_scores` | IELTS, TOEFL, GRE and others: `overall`, `sub_scores` (JSON), `is_planned` |

### 2.3 Academic directory (core product)
| Table | Purpose |
|---|---|
| `countries` | ISO-2 `code`, `slug`, `name_en`, `name_fa` |
| `research_fields` | Two-level bilingual taxonomy (`parent_id` self-FK, RESTRICT). The API enforces the two-level depth. |
| `universities` | `country_id`, city, website, description, `logo_url`, `ranking_note` |
| `departments` | Belongs to a university; (`university_id`, `name`) is unique |
| `professors` | `university_id`, `department_id`, `title`, `bio`, `email` (shown only to logged-in users), `email_hidden`, `accepting_students`, profile/lab/Scholar URLs |
| `positions` | PhD (and other) opportunities: `professor_id` (optional), `funding_status`, `funding_type`, `deadline`, `start_date`, `apply_url` |
| `programs` | Master's and PhD programs: tuition, `next_deadline`, `ielts_min`, `toefl_min`, `gre_required`, `scholarship_available` |
| `professor_research_fields`, `position_research_fields`, `program_research_fields` | M:N links to `research_fields` |

All directory records share `is_published`, `source_url`, `last_verified_at` (freshness), `view_count` (analytics) and `note_fa` (an optional Persian note).

### 2.4 Student workspace
| Table | Purpose |
|---|---|
| `saved_items` | Shortlist. Exactly one of `professor_id`, `position_id`, `program_id` is set; uniqueness is per (user, target). |
| `applications` | The student's applications: status pipeline, deadline, interview and decision dates, optional links to university, program, position and professor (SET NULL) |
| `application_checklist_items` | Per-application checklist, optionally linked to a document |
| `supervisor_contacts` | Professor contact log: channel, subject, body, `sent_at`, status, `follow_up_at` |

### 2.5 Commerce
| Table | Purpose |
|---|---|
| `services` | Sellable services and packages (`kind`), category, bilingual texts, `price_irr`, `price_eur`, `requires_request`, `revisions_included`, `validity_days`, `is_active` |
| `package_items` | Components of a package (`package_id` → `service_id`, `quantity`) |
| `coupons`, `coupon_services` | Percent or fixed discount, expiry, usage limit, optional service restriction |
| `service_requests` | Package or custom request → the admin quotes → `order_id` |
| `orders` | `number` (e.g. `AWM-2026-00042`), `student_id`, `mentor_id`, `status`, `currency`, `subtotal`, `discount`, `total`, coupon snapshot, `expires_at` (validity), `paid_at` |
| `order_items` | Snapshot of title and price; `package_service_id` when expanded from a package; `status`, `revisions_allowed`, `revisions_used`, `delivered_at`, `completed_at` |
| `reviews` | 1:1 with an order item; published as a testimonial only with student consent (`allow_publish`) and admin approval |
| `payments` | `method` (`zarinpal` / `manual_transfer`), `status`, `amount`, `currency`, `gateway_authority` (unique), `gateway_ref_id`, `receipt_document_id`, `verified_by_id` |

### 2.6 Delivery and communication
| Table | Purpose |
|---|---|
| `documents` | Private files: `owner_id` (always the student), `uploaded_by_id`, optional `order_id` and `order_item_id`, `storage_key` (unique path on the volume), MIME type, size |
| `messages`, `message_attachments` | Per-order message thread with document attachments |
| `order_read_states` | (`order_id`, `user_id`) → `last_read_message_id`, used for unread counts |
| `mentoring_sessions` | Order-bound sessions: `scheduled_at`, duration, `meeting_url`, status, shared `summary`, mentor-only `private_notes`, `reminder_sent_at` |
| `notifications` | In-app notifications, rendered in the recipient's language when created |

### 2.7 Content, leads, operations
| Table | Purpose |
|---|---|
| `articles` | (`locale`, `slug`) unique, `translation_group`, markdown body (MEDIUMTEXT), `status`, `published_at` (a future date schedules publication), SEO fields |
| `pages` | Editable static pages (about, terms, privacy, refund-policy) in fa and en |
| `faqs` | Bilingual Q&A with ordering |
| `leads` | Contact form and free-consultation requests, with status and admin note |
| `site_settings` | Key → JSON value (brand, contacts, payment instructions, default mentor, expiry rules) |
| `audit_logs` | `actor_id`, `action`, `entity_type`, `entity_id`, `data` (JSON, secrets redacted), `ip`, `created_at` |

## 3. ERD (core relationships)

```mermaid
erDiagram
    users ||--o{ user_roles : has
    users ||--o| student_profiles : has
    users ||--o{ educations : has
    users ||--o{ test_scores : has
    users ||--o{ applications : tracks
    users ||--o{ saved_items : saves
    countries ||--o{ universities : contains
    universities ||--o{ departments : has
    universities ||--o{ professors : employs
    universities ||--o{ positions : offers
    universities ||--o{ programs : offers
    professors ||--o{ positions : supervises
    research_fields ||--o{ research_fields : parent_of
    professors }o--o{ research_fields : tagged
    positions }o--o{ research_fields : tagged
    programs }o--o{ research_fields : tagged
    applications ||--o{ application_checklist_items : has
    applications ||--o{ supervisor_contacts : logs
    services ||--o{ package_items : bundles
    users ||--o{ service_requests : submits
    service_requests |o--o| orders : quoted_as
    users ||--o{ orders : "buys (student)"
    users ||--o{ orders : "serves (mentor)"
    orders ||--|{ order_items : contains
    order_items }o--|| services : of
    order_items ||--o| reviews : reviewed_by
    orders ||--o{ payments : paid_by
    orders ||--o{ messages : thread
    orders ||--o{ mentoring_sessions : schedules
    orders ||--o{ documents : files
    messages }o--o{ documents : attaches
    users ||--o{ notifications : receives
    users ||--o{ audit_logs : acts
```

## 4. Indexing strategy

| Need | Index |
|---|---|
| Directory keyword search | FULLTEXT: `universities(name)`, `professors(full_name, bio)`, `positions(title, description)`, `programs(name, description)`, `articles(title, excerpt)`. Queried in BOOLEAN MODE with prefix terms. |
| Directory filters | `university_id`, `country_id`, `degree_level`, `funding_status`, `deadline`, `next_deadline`, `scholarship_available`, `is_published`, `last_verified_at` (stale-record reports), link-table `research_field_id` |
| Article listing | composite (`locale`, `status`, `published_at`) |
| Dashboards | `orders(student_id)`, `orders(mentor_id)`, `orders(status)`, `order_items(status)`, `mentoring_sessions(scheduled_at)`, `messages(order_id)` |
| Notification bell | composite (`user_id`, `is_read`, `id`) |
| Payments | unique `gateway_authority`, `payments(status)` |
| Audit | (`entity_type`, `entity_id`), `actor_id`, `action`, `created_at` |

## 5. Important constraints and rules
- **Circular references** are created after the tables (`use_alter`): `student_profiles.cv_document_id → documents` and `service_requests.order_id → orders`.
- **`saved_items` "exactly one target"** is enforced in the API, not with a CHECK constraint: MySQL forbids CHECK constraints on columns used by `ON DELETE CASCADE` foreign keys.
- **Referential actions:**
  - RESTRICT protects referenced business data (countries → universities, universities → directory records, services → order items, users → orders).
  - CASCADE removes dependent personal data (profiles, applications, saved items, tokens).
  - SET NULL keeps history when optional links disappear (departments, supervisors, documents in checklists).
- **Price snapshots:** order items copy the title and unit price, so later catalog edits never change past orders.
- **Anonymization** (deletion request): personal rows and files are deleted. The `users` row is kept with placeholder values, so orders and payments stay intact for accounting.
- **Directory deletes** are refused with `409 in_use` while records still reference the row.

## 6. Data lifecycle

| Data | Retention |
|---|---|
| Orders, payments, invoices | Kept, as required for accounting (exact period: open legal question) |
| Student documents | Until account deletion, then deleted from disk |
| Refresh / one-time tokens | Expire automatically; old rows can be purged |
| Audit logs | Kept (proposed 2 years, **assumption — pending founder review**) |
| Directory data | Kept; `last_verified_at` shows freshness, and admins filter stale records by age |
