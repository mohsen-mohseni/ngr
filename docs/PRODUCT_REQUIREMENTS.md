# Product Requirements

> Source of truth for decisions: `DISCOVERY_LOG.md`. Items marked **(assumption — pending founder review)** were decided by Claude after the founder delegated discovery phases 4–7.

## 1. Product summary

A bilingual (Persian/English) academic consulting platform run by a solo founder as a **personal brand** (working name "ApplyWithMe", not final). It helps Persian-speaking students in Iran and abroad apply to **Master's and PhD** programs worldwide, in any field.

The platform has three jobs:
1. **Sell and deliver** fixed-price consulting services and packages: application consulting, document writing and review, PhD admissions, language mentoring, interview prep, and academic emails.
2. **Attract and convert visitors** through a free, public, SEO-friendly directory of universities, professors, PhD positions and Master's/PhD programs, plus articles.
3. **Organize the student's journey**: profile, shortlist, application tracker, documents, sessions, and messages with the mentor.

### Business model
| Aspect | Decision |
|---|---|
| Operator | Solo founder (admin and mentor). More mentors may be added later |
| Model | Single-brand agency, not a marketplace. The admin assigns the mentor |
| Revenue | Fixed-price services and packages. No hourly billing, no subscriptions |
| Lead magnet | Free initial consultation / profile evaluation request |
| Legal entity | Iran |
| Customers | Persian speakers inside Iran and in the diaspora |
| AI features | Out of scope |

## 2. Personas

### P1: Sara, Master's applicant in Iran
- 24, Bachelor's in Industrial Engineering from an Iranian university, IELTS 6.5 planned.
- Wants an English-taught Master's in Germany, the Netherlands or Italy, ideally with a tuition waiver or scholarship.
- Uses a phone first, reads Persian more comfortably, and pays with an Iranian bank card (Shaparak). Telegram and WhatsApp are accessible only intermittently.
- **Needs:** a trustworthy Persian guide, help picking programs, SOP and CV review, deadline tracking.
- **Frustrations:** opaque agency pricing, being lost among English-only resources, chasing consultants on Telegram.

### P2: Reza, PhD applicant in the diaspora
- 29, MSc in Computer Science, working in Turkey (or the UAE or Canada).
- Wants a funded PhD (a salaried position in Europe or an RA/TA in North America) in machine learning.
- Has no Iranian bank card, so pays in EUR by manual transfer.
- **Needs:** to find supervisors and open funded positions, cold-email review, a research proposal, interview prep.
- **Frustrations:** sending cold emails blind, no structured record of professor contacts.

### P3: Founder, mentor and admin
- Runs everything alone: sells services, delivers them, maintains the professor database and writes articles.
- **Needs:** one place for orders, payments, messages, documents and sessions; fast bulk data entry (CSV); simple content management; low operating overhead.

## 3. Functional requirements

IDs are referenced from `FEATURES.md` and `DEVELOPMENT_ROADMAP.md`.

### 3.1 Public website
- **FR-PUB-1** Bilingual public site under `/fa/...` and `/en/...`. Persian is the default.
- **FR-PUB-2** Pages: home, about (founder profile), services and service detail, pricing, articles, FAQ, testimonials, contact, free consultation request, legal pages (terms, privacy, refund).
- **FR-PUB-3** Public directory: universities, professors, PhD positions, programs. Search and filters by country, university, research field, funding, degree level and deadline.
- **FR-PUB-4** Professor emails are visible only to logged-in users. All other directory data is public.
- **FR-PUB-5** SEO: server-rendered pages, per-locale URLs, `hreflang`, sitemap, editable SEO title and description for articles, pages and services.
- **FR-PUB-6** Contact and free-consultation forms create **leads** for the admin.

### 3.2 Accounts
- **FR-ACC-1** Register with email and password. Email verification. Password reset. Change password.
- **FR-ACC-2** Login sessions use a short-lived access token and a revocable refresh token.
- **FR-ACC-3** Each user picks a preferred locale, used for emails and notifications.
- **FR-ACC-4** Users can request account deletion; the admin anonymizes the account. **(assumption — pending founder review)**

### 3.3 Student profile and journey
- **FR-STU-1** Intake profile: residence country and city, target degree, target countries, intake, research interests, career goals, links, education history, language/test scores, CV document.
- **FR-STU-2** The profile must be complete before purchasing or requesting a service.
- **FR-STU-3** Save professors, positions and programs to a shortlist.
- **FR-STU-4** Application tracker: multiple applications, each with a target (program, position, professor or free-text university), status pipeline, deadline, interview and decision dates, funding notes, a document checklist, and a supervisor-contact log. **(assumption — pending founder review)**
- **FR-STU-5** Document library: upload, download and delete own documents, and see documents the mentor delivered.

### 3.4 Catalog, orders and requests
- **FR-CAT-1** The admin manages services (7 categories) and packages (bundles of services with quantities). Prices are in IRR (required) and EUR (optional). Each service has a configurable number of revisions included.
- **FR-CAT-2** Simple services with `requires_request = false` can be bought directly.
- **FR-CAT-3** Packages, and optionally some services, require a **service request**. The admin replies with a quote, which creates a pending order for the student to pay.
- **FR-CAT-4** Coupons: percentage or fixed amount, expiry, usage limit, optional restriction to specific services. **(assumption — pending founder review)**
- **FR-ORD-1** An order holds items. Each item has its own status: `not_started → in_progress → delivered → completed`.
- **FR-ORD-2** Paid orders are auto-assigned to the default mentor; the admin can reassign.
- **FR-ORD-3** Revision loop: each mentor "deliver" counts one revision, up to the item's limit. The student confirms completion, or the item is auto-confirmed after N days (default 7). **(assumption — pending founder review)**
- **FR-ORD-4** After completion the student can leave a review (rating and comment). The admin decides whether to publish it as a testimonial.
- **FR-ORD-5** Packages expire after a configurable validity period (default 6 months).

### 3.5 Payments
- **FR-PAY-1** IRR orders: Zarinpal online gateway, or manual transfer with receipt upload.
- **FR-PAY-2** EUR orders: manual transfer only, following instructions the admin edits. **(assumption — pending founder review)**
- **FR-PAY-3** The admin approves, rejects or refunds manual payments. Refunds happen outside the platform; the system records the status.
- **FR-PAY-4** Printable order receipt. It is not an official tax invoice.
- **FR-PAY-5** No partial payments or instalments in MVP.

### 3.6 Mentoring
- **FR-MEN-1** One message thread per order, with document attachments.
- **FR-MEN-2** The mentor schedules online sessions (date and time, duration, external meeting link), records a shared summary and private notes, and marks status. **(assumption — pending founder review)**
- **FR-MEN-3** Session reminders 24 hours before, by email and in-app.
- **FR-MEN-4** The mentor sees assigned students' profiles and applications, read-only.
- **FR-MEN-5** The mentor dashboard shows active orders, items in progress, items awaiting confirmation, upcoming sessions and unread messages.

### 3.7 Notifications
- **FR-NOT-1** In-app notifications and email (SMTP) for: verification, password reset, order paid, quote ready, payment approved or rejected, new message, document delivered, session scheduled or changed, session reminder, item auto-confirmed.
- **FR-NOT-2** No SMS, Telegram bot or WhatsApp integration in MVP. Telegram and WhatsApp appear only as contact links. **(assumption — pending founder review)**

### 3.8 Administration and CMS
- **FR-ADM-1** User management: create mentors, set roles, deactivate, anonymize.
- **FR-ADM-2** Order, request, payment, coupon and service management.
- **FR-ADM-3** Directory CRUD (countries, research-field taxonomy, universities and departments, professors, positions, programs), CSV import with a dry run, and a "stale records" filter.
- **FR-ADM-4** CMS: per-locale articles (optionally linked as translations), static pages, FAQ, review moderation, media upload, scheduled publishing.
- **FR-ADM-5** Leads inbox. Site settings (contact info, social links, payment instructions, default mentor, order expiry, auto-confirm days).
- **FR-ADM-6** Dashboard stats (users, paid orders, revenue per currency, leads, conversion, top viewed directory records, top services) and an audit log.

## 4. Non-functional requirements

| ID | Area | Requirement |
|---|---|---|
| NFR-1 | Localization | Complete fa/en UI. Proper RTL/LTR. Jalali calendar and Persian digits in `fa`. Correct handling of mixed-direction text |
| NFR-2 | SEO | Public pages server-rendered. Lighthouse SEO ≥ 90. Canonical URL and `hreflang` per page |
| NFR-3 | Performance | Public pages: LCP < 2.5 s on 4G. Directory list API p95 < 300 ms with about 50k records |
| NFR-4 | Responsiveness | Mobile-first, 360 px and up |
| NFR-5 | Accessibility | WCAG 2.1 AA target: contrast, keyboard navigation, labels, focus states |
| NFR-6 | Security | See `SECURITY.md`: OWASP ASVS L1 baseline, private documents, audit log |
| NFR-7 | Privacy | Minimal data collection, consent at registration, deletion via anonymization |
| NFR-8 | Reliability | Single-VPS deployment. Daily backups. Restore tested. RPO 24 h, RTO 4 h **(assumption — pending founder review)** |
| NFR-9 | Maintainability | Modular monolith, typed code, migrations, automated tests on critical flows, CI |
| NFR-10 | Operability | Runs with `docker compose`. No infrastructure beyond MySQL without founder approval |
| NFR-11 | Scale (initial) | About 1–5k monthly visitors and up to about 100 active students. The architecture allows vertical scaling **(assumption — pending founder review)** |

## 5. User journeys

### J1: Discover → free consultation → buy a service
1. Sara finds a Persian article or a program page through Google (`/fa/programs/...`).
2. She browses services and opens "Free profile evaluation" to submit the form, which creates a lead.
3. The founder contacts her (email, phone, or a Telegram link) and recommends "SOP review".
4. Sara registers and verifies her email, then completes her profile (education, CV upload, targets).
5. She opens the service, clicks **Buy**, optionally applies a coupon, and an order is created (`pending_payment`).
6. She pays with Zarinpal. The callback verifies the payment, the order becomes `paid`, and it is auto-assigned to the founder. Both get notifications.

### J2: Package request → quote → pay
1. Reza opens "Full PhD package" (`requires_request = true`) and submits a request with a message and preferred currency (EUR).
2. The admin reviews his profile, quotes €X, and a pending order is created. Reza is notified.
3. Reza opens the order and sees the EUR transfer instructions (J3).

### J3: Manual payment verification
1. The student picks "Manual transfer", sees instructions from settings, then uploads a receipt with a reference and payment date. The order becomes `awaiting_verification`.
2. The admin sees the payment in **Payments → Pending** and opens the receipt.
3. **Approve:** the payment is `succeeded`, the order is `paid`, the mentor is assigned, and the student is notified.
4. **Reject:** the payment is `rejected` with a note, the order returns to `pending_payment`, and the student is notified.

### J4: Document revision loop
1. The student uploads a draft SOP to the order thread.
2. The mentor sets the item to `in_progress`, edits, and clicks **Deliver** with the revised file. The revision count goes up (1 of 3), the item becomes `delivered`, and the student is notified.
3. The student replies with feedback in the thread and the mentor delivers again (2 of 3).
4. The student clicks **Confirm completion**, or the item auto-confirms after 7 days. The item becomes `completed`.
5. The student is invited to leave a review. The admin may publish it.

### J5: Application tracking
1. Reza saves professors and positions from the directory to his shortlist.
2. From a saved position he creates an application, which is pre-filled with the university and country and gets a default checklist (CV, SOP, transcripts, references, language certificate).
3. He logs cold emails to the professor (sent → no reply → follow-up → replied) and attaches documents to checklist items.
4. He moves the application through `preparing → submitted → interview → offer`. His mentor sees the pipeline read-only during sessions.

### J6: Founder maintains the directory
1. The admin downloads the CSV template, fills in 50 professors, and runs **Import (dry run)**, which reports row errors.
2. After fixing the errors they run the real import, and records are published.
3. Monthly, the admin filters "not verified in 180 days", re-checks the sources, and updates `last_verified_at`.

## 6. Out of scope (MVP)
Marketplace and mentor payouts, subscriptions, AI features, SMS, Telegram or WhatsApp bots, calendar sync or availability booking, video integration, a dedicated IELTS tracker, an interview question bank, an email template library, student-suggested professors, professor claiming of profiles, a dark theme, and native mobile apps.

## 7. Open questions
- **Hosting location:** Iran or abroad. This affects Zarinpal reachability, access from inside Iran, and latency for diaspora users.
- **Legal texts:** terms, privacy policy and refund policy must be supplied by the founder or a lawyer.
- **Prices:** set in the admin panel later.
- **Brand name and logo:** "ApplyWithMe" is a working name.
- **Zarinpal merchant registration:** requires a registered business or individual merchant account and an approved domain.
- **EUR collection method:** which bank or account receives diaspora payments.
- **Mentors:** when added, decide how payouts are tracked (currently out of scope).
