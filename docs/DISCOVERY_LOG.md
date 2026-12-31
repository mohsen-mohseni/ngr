# Requirements Discovery Log

Working record of decisions made during discovery. Source for the final `docs/*.md` deliverables.
Status legend: **Decided** · **Tentative** · **Open**

---

## Phase 1 — Business Model & Product Scope

### Decided
| # | Topic | Decision |
|---|-------|----------|
| 1 | Operator | Solo founder; exploratory personal-brand project, no existing clients/tooling |
| 2 | Business model | Single-brand agency (not a marketplace) |
| 3 | Mentor assignment | Admin assigns mentor; students do not choose |
| 3 | Mentors at launch | Founder only; data model must allow more mentors later |
| 6 | Legal entity | Iran |
| C1 | Customers | Persian speakers inside Iran **and** abroad (diaspora) |
| 7 | Degree levels | Master's and PhD |
| 8 | Destination countries | All (no restriction in data model) |
| 9 | Academic fields | All |
| 10/C5 | Pricing model | Fixed-price services and packages only; no hourly billing, no subscriptions |
| C2 | Professor/PhD database | Fully public, searchable by anyone (SEO asset) |
| C3 | Database population | No existing data; grows manually through admin during MVP |
| 11 | Articles | Public article/blog section required |
| 13/C4 | MVP services | All 7 service areas (A–G) sellable & deliverable via one generic workflow; dedicated tools (IELTS tracker, interview bank, email templates) deferred |
| 14 | AI features | Out of scope |

### Tentative
| Topic | Note |
|-------|------|
| Brand | "ApplyWithMe" working name; no logo/site/socials |
| Prices | Decided later; must be admin-editable |
| Mentor earnings tracking | Not needed while solo; deferred |
| Launch date / budget / maintainer | None fixed; goal is a lean MVP to validate the idea → keep deployment simple |

### Implications to carry forward
- Iran + diaspora ⇒ Iranian gateway **plus** a manual/offline payment option (Phase 5).
- Personal brand ⇒ site presents the founder as the consultant (to confirm in Phase 2).
- Public database ⇒ SEO-friendly professor/position pages (Phase 3, 6).

---

## Phase 2 — Users, Roles & Service Workflow

All decisions accepted as recommended by the founder.

### Decided
| # | Topic | Decision |
|---|-------|----------|
| Q1 | Roles | Visitor, Student, Mentor, Admin. Founder holds Admin + Mentor. No Content Manager / Super Admin / Professor roles in MVP (addable later). Roles are multi-assignable per user. |
| Q2 | Branding | Personal brand: founder presented by name/photo/story; "mentors" page can list more people later |
| Q3 | Purchase flow | Hybrid: simple services purchasable directly; packages go through request → admin review/price adjustment → payment |
| Q4 | Lead magnet | Free initial consultation / profile-evaluation request form |
| Q5 | Student intake | Minimum profile (contact, residence country, education history + GPA, target degree/countries, research interests, test scores optional, CV) required **before purchase** |
| Q6 | Accounts | Registration required to purchase; visitors can browse and submit contact/free-consultation forms |
| Q7 | Packages | A package is a bundle of service items with quantities; each item tracked separately with its own status |
| Q8 | Revisions / expiry | Revision limit configurable per service (default 3); package validity configurable (default 6 months) |
| Q9 | Communication | In-platform message thread per order with attachments, plus founder's Telegram/WhatsApp shown for quick contact |
| Q10 | Live sessions | External meeting tool; mentor pastes meeting link into a session (no video integration in MVP) |
| Q11 | Completion | Mentor marks item complete → student confirms (auto-confirm after N days); student then invited to leave a review, which admin can publish as a testimonial |

### Assumptions made on founder's behalf (no explicit recommendation was given; revisit if wrong)
- Q5: intake required before purchase (not after).
- Q8: default values 3 revisions / 6 months.
- Q11: student confirmation step with auto-confirm; testimonials need admin approval before publishing.

---

## Phase 3 — Professor, University & PhD Opportunity Database

Founder: "go with your recommendations, include master's programs too, start the project".

| # | Topic | Decision |
|---|-------|----------|
| Q1 | Master's programs | **Included.** `Program` entity covers Master's and PhD degree programs |
| Q2 | Positions | `Position` (PhD opportunity) is separate from `Professor`; supervisor optional |
| Q3 | Data entry | Admin forms + CSV import (with dry-run validation). No web scraping |
| Q4 | Professor emails | All data public, **email visible only to logged-in users** |
| Q5 | Funding | status: fully_funded / partially_funded / self_funded / unknown; type: salaried / scholarship / assistantship / other |
| Q6 | Freshness | `source_url` + `last_verified_at` on every record; positions past deadline shown as closed; admin "stale records" filter |
| Q7 | Research areas | Controlled 2-level bilingual taxonomy managed by admin |
| Q8 | Data language | Records in English; taxonomy/labels bilingual; optional Persian note (`note_fa`) |
| Q9 | Professor data | Name, title, affiliation, fields, short bio, links (profile/lab/Scholar). No publications stored |
| Q10 | Contributions | No student suggestions, no professor claiming in MVP |
| Q11 | Search | MySQL FULLTEXT + filters (country, university, field, funding, degree, deadline) |
| Q12 | Shortlist | Logged-in students save professors/positions/programs and link them to applications |

---

## Phases 4–7 — Decided by Claude (founder delegated; REVIEW REQUIRED)

The founder asked to skip the remaining interview and start building. Every item below is an **assumption** made by Claude and must be reviewed.

### Phase 4 — Applications & mentoring
- A1. Students manage multiple applications. Each targets a program, position, professor, or a free-text university; it has a deadline, status (researching → preparing → submitted → interview → offer/rejected → accepted/declined/withdrawn), funding notes, interview date, decision date.
- A2. Per-application document checklist and supervisor-contact log (date, channel, subject, status: sent/replied/no_reply/follow_up).
- A3. Mentoring is online only, individual sessions. The mentor creates a session (date/time, duration, meeting link). No availability calendar, no calendar sync, no video integration in MVP.
- A4. Session reminder email + in-app notification 24h before. Rescheduling and cancellation through the mentor; students ask via order messages.
- A5. Mentors can see an assigned student's profile and applications (read-only). They cannot see other students.
- A6. With one mentor, a "default mentor" setting auto-assigns paid orders; the admin can reassign.

### Phase 5 — Payments, pricing, notifications
- B1. Currencies: IRR (shown to users as Toman) required on each service; EUR optional for customers abroad.
- B2. IRR payments go through **Zarinpal** (online gateway) or a **manual transfer** with receipt upload. EUR payments are manual only (bank transfer or another arranged method), with instructions editable by the admin. The admin approves or rejects manual payments.
- B3. Coupons: percentage or fixed amount, expiry, usage limit, optional restriction to specific services.
- B4. No partial payments or instalments. Refunds are recorded by the admin (status change); the money is returned outside the platform.
- B5. A printable order receipt, not an official tax invoice.
- B6. Notifications are in-app plus email (SMTP). No SMS, Telegram bot or WhatsApp integration in MVP; Telegram/WhatsApp links appear only as contact info.

### Phase 6 — Content, design, bilingual
- C1. Built-in CMS: articles (per language, optionally linked as translations), static pages (about, terms, privacy, refund), FAQ, testimonials (from approved reviews), site settings. SEO title/description per article and page. Scheduled publishing via `published_at`.
- C2. URLs `/fa/...` and `/en/...`. Persian is the default. Jalali calendar and Persian digits in `fa`; Gregorian in `en`.
- C3. Design: academic-premium and minimal. Navy + warm gold accent, Vazirmatn (fa) and Inter (en) fonts, light theme only in MVP, mobile-first, WCAG AA contrast.
- C4. Brand name kept configurable (working name "ApplyWithMe").

### Phase 7 — Security, infrastructure, legal
- D1. Email + password auth with email verification and password reset. No phone verification or social login in MVP.
- D2. JWT access token (15 min) and rotating refresh token (30 days, stored hashed in DB, revocable) in httpOnly cookies, plus CSRF double-submit. A Bearer header is also accepted for API clients.
- D3. Uploaded student documents are stored privately on disk (Docker volume), served only through authorized endpoints. 10 MB limit; pdf/doc/docx/txt/jpg/png allowed.
- D4. Audit log of admin and mentor write actions.
- D5. A user can request account deletion from their profile; the admin completes it (personal data anonymized, financial records kept).
- D6. Single VPS with Docker Compose (MySQL, backend, frontend, nginx, scheduler). No Redis or Elasticsearch. Hosting location (Iran vs abroad) remains **OPEN**: it affects Zarinpal reachability and access from inside Iran.
- D7. Background work: FastAPI background tasks for emails, plus a lightweight scheduler container that runs periodic jobs (reminders, auto-confirm, package expiry).
- D8. The founder must supply the legal texts (terms, privacy, refund policy). Pages exist as editable CMS pages.

### Technical choices (Claude)
- Frontend: **Next.js (App Router) + TypeScript**, chosen over a Vite SPA because the public database and articles need server-side rendering for SEO. Uses Tailwind CSS (logical properties for RTL), next-intl, TanStack Query, react-hook-form + zod.
- Backend: FastAPI, SQLAlchemy 2.x (sync, PyMySQL), Alembic, Pydantic v2, modular monolith.
- Bilingual storage: `*_fa` / `*_en` column pairs for short structured content (services, taxonomy, FAQ, pages). Articles are per-locale rows linked by `translation_group`, so Persian content can be written natively rather than translated.
