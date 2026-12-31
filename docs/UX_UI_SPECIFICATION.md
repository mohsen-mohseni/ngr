# UX / UI Specification

> The visual direction is **(assumption — pending founder review)**: academic-premium and minimal, light theme only, navy with a warm gold accent. The brand name is configurable (working name "ApplyWithMe"). There is no logo yet; a wordmark is used until one exists.

## 1. Design principles
1. **Credible before clever.** Calm layouts, real data, clear sources and "last verified" dates.
2. **Simple surface, complex engine.** One primary action per screen, with progressive disclosure.
3. **Native in both languages.** Persian is designed first, not mirrored afterwards. Persian copy is written, not machine-translated.
4. **Mobile-first.** Most Iranian users arrive on phones.
5. **Status is always visible.** Orders, items, payments and applications all show a status badge and the next step.

## 2. Design tokens

### 2.1 Color
| Token | Hex | Use |
|---|---|---|
| `primary-900` | `#0B1F3A` | Header, footer, headings |
| `primary-700` | `#163A66` | Primary buttons, links |
| `primary-500` | `#2B5C99` | Hover and focus accents |
| `primary-100` | `#E6EEF8` | Tinted backgrounds |
| `accent-500` | `#C8963E` | Highlights, featured badges, small CTA accents (never body text on white) |
| `accent-100` | `#F7EEDC` | Accent backgrounds |
| `neutral-900` | `#111827` | Body text |
| `neutral-600` | `#4B5563` | Secondary text |
| `neutral-300` | `#D1D5DB` | Borders |
| `neutral-50` | `#F9FAFB` | Page background |
| `success-600` | `#15803D` | Paid, completed, open |
| `warning-600` | `#B45309` | Pending, awaiting verification, deadline soon |
| `danger-600` | `#B91C1C` | Rejected, closed, errors |
| `info-600` | `#0369A1` | In progress, informational |

All text and background pairs must meet WCAG AA (4.5:1 for body text, 3:1 for large text and UI elements).

### 2.2 Typography
| Token | fa (Vazirmatn) | en (Inter) | Use |
|---|---|---|---|
| `display` | 40/56, 800 | 44/52, 700 | Hero |
| `h1` | 32/48, 700 | 32/40, 700 | Page title |
| `h2` | 24/38, 700 | 24/32, 600 | Section |
| `h3` | 20/32, 600 | 20/28, 600 | Card title |
| `body` | 16/28, 400 | 16/24, 400 | Text |
| `small` | 14/24, 400 | 14/20, 400 | Meta, helper text |
| `caption` | 12/20, 500 | 12/16, 500 | Badges, labels |

- Persian needs a **taller line height** (about 1.75) than English (about 1.5).
- Don't use letter-spacing or all-caps on Persian text.
- Mixed content: within a Persian page, English runs inherit the Persian font stack, which falls back to Inter for Latin glyphs. Stack: `Vazirmatn, Inter, system-ui, sans-serif`.

### 2.3 Spacing, radii, elevation
- **Spacing scale (px):** 4, 8, 12, 16, 24, 32, 48, 64, 96. Section padding is 64 on desktop and 40 on mobile.
- **Radii:** `sm` 6 (inputs, badges), `md` 10 (buttons, cards), `lg` 16 (modals, hero cards), `full` (avatars, pills).
- **Shadows:** `sm` for cards, `md` for dropdowns and popovers, `lg` for modals. Borders are preferred over heavy shadows.
- **Max content width:** 1200 px. Reading width for articles is about 72ch.

### 2.4 Breakpoints
| Name | Min width | Layout |
|---|---|---|
| base | 0 | One column, bottom-sheet filters, hamburger navigation |
| `sm` | 640 | Two-column cards |
| `md` | 768 | Directory filters as a collapsible side panel |
| `lg` | 1024 | Persistent filter sidebar, dashboard sidebar |
| `xl` | 1280 | Three-column cards, wider tables |

## 3. Components
| Group | Components |
|---|---|
| Base | Button (primary, secondary, ghost, danger; sizes; loading), IconButton, Link, Badge/StatusBadge, Avatar, Tooltip, Spinner, Skeleton |
| Forms | TextField, Textarea, Select, Combobox (async, for university and professor lookup), MultiSelect (countries, fields), Checkbox, Radio, Switch, DatePicker (Jalali in fa, Gregorian in en), FileUpload (drag and drop, size and type hints), MoneyInput (IRR in Toman, EUR), PasswordField (strength hint) |
| Feedback | Toast, Alert, EmptyState, ErrorState, ConfirmDialog |
| Layout | PublicHeader (logo, nav, language switch, login or account), PublicFooter, DashboardShell (sidebar, topbar, notifications bell), PageHeader (title, breadcrumbs, actions), Tabs, Card, DataTable (sortable, paginated, responsive → cards on mobile), Pagination, Drawer, Modal |
| Domain | ServiceCard, PackageCard (included items list), PriceTag, DirectoryCard (professor, position, program, university), FilterPanel, FundingBadge, DeadlineBadge (open, closing ≤ 14 days, closed), SaveButton (bookmark), OrderItemProgress (status and revisions x/y), MessageThread, DocumentList, SessionCard, ApplicationKanban/List, ChecklistEditor, ContactLog, NotificationList, MarkdownRenderer (RTL-aware), ReceiptView (printable) |

## 4. Page inventory

### 4.1 Public (`/{locale}/…`)
| Route | Page | Notes |
|---|---|---|
| `/` | Home | Hero (founder value proposition), services, "find your supervisor" search box, featured positions and programs, testimonials, latest articles, CTA for a free consultation |
| `/about` | About | CMS page with the founder's photo, story and credentials |
| `/services` | Services | Grouped by category. Packages highlighted |
| `/services/[slug]` | Service detail | Description, deliverables, revisions, price, then Buy or Request (by `requires_request`) |
| `/pricing` | Pricing | Comparison of packages and services |
| `/universities`, `/universities/[slug]` | Universities | Detail lists professors, open positions and programs |
| `/professors`, `/professors/[slug]` | Professors | Email shown, or a "log in to see email" prompt |
| `/positions`, `/positions/[slug]` | PhD positions | Open-only toggle, deadline sort |
| `/programs`, `/programs/[slug]` | Programs | Master's and PhD |
| `/articles`, `/articles/[slug]` | Articles | Locale-specific list; link to the other language's version if one exists |
| `/faq` | FAQ | Accordion by category |
| `/contact` | Contact | Form, plus email, phone, Telegram and WhatsApp links |
| `/free-consultation` | Free consultation | Lead form |
| `/terms`, `/privacy`, `/refund-policy` | Legal | CMS pages |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Auth | |

### 4.2 Student (`/{locale}/dashboard/…`)
| Route | Page |
|---|---|
| `/dashboard` | Overview: profile completeness meter, next deadlines, active orders, upcoming sessions, unread messages |
| `/dashboard/profile` | Tabs for personal and targets, education, test scores, CV |
| `/dashboard/saved` | Tabs for professors, positions and programs |
| `/dashboard/applications`, `/[id]` | List or kanban by status. Detail tabs: overview, checklist, contacts |
| `/dashboard/orders`, `/[id]` | Order detail: items and progress, payment box, messages, documents, sessions, receipt |
| `/dashboard/requests` | Service requests and their quotes |
| `/dashboard/documents` | Document library |
| `/dashboard/sessions` | Upcoming and past sessions |
| `/dashboard/payments` | Payment history |
| `/dashboard/notifications` | Notification center |
| `/dashboard/account` | Email, password, language, delete-account request |

### 4.3 Mentor (`/{locale}/mentor/…`)
`/mentor` (dashboard), `/mentor/orders`, `/mentor/orders/[id]` (items with start and deliver, thread, documents, sessions), `/mentor/students`, `/mentor/students/[id]` (read-only profile and applications), `/mentor/sessions`.

### 4.4 Admin (`/{locale}/admin/…`)
`/admin` (stats), `users`, `orders`, `requests`, `payments` (pending queue first), `services`, `coupons`, `countries`, `research-fields`, `universities`, `professors`, `positions`, `programs`, `import`, `articles`, `pages`, `faqs`, `reviews`, `leads`, `settings`, `audit-logs`.

Admin CRUD screens share a **config-driven resource list and form**: column and field definitions per resource. That avoids building about 15 hand-made screens.

## 5. Navigation
- **Public header:** Services · Directory (Universities, Professors, PhD Positions, Programs) · Articles · About · Contact · language switch · Login / Dashboard. A "Free consultation" CTA button is always visible.
- **Footer:** quick links, legal pages, contact and social links, language switch.
- **Dashboard sidebar:** the student, mentor and admin menus are separate. Users with several roles get a **role switcher** in the top bar (for example, the founder switches between Mentor and Admin).
- **Breadcrumbs** on directory detail and dashboard detail pages.
- The **language switch** keeps the current page: it maps `/fa/x` to `/en/x`. For articles it goes to the linked translation if one exists, otherwise to the other language's article list.

## 6. Bilingual and RTL/LTR rules
| Topic | Rule |
|---|---|
| Direction | `<html lang="fa" dir="rtl">` or `<html lang="en" dir="ltr">`. Never hard-code left or right. Use logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`) |
| Icons | Directional icons (arrows, chevrons, "back") flip in RTL (`rtl:rotate-180`). Non-directional icons (search, check, play/media) don't |
| Mixed text | English names, titles, emails, URLs and code inside Persian text go in `<bdi>` or `dir="auto"` so punctuation doesn't jump. Directory records (English) on Persian pages render in `dir="ltr"` blocks with `text-start` alignment |
| Inputs | Email, URL, phone and numeric inputs are always `dir="ltr"`. Free-text inputs use `dir="auto"` |
| Numbers | fa: Persian digits (`۰-۹`) through `Intl.NumberFormat('fa-IR')`. en: Latin digits. Form inputs accept both digit sets and normalize to Latin before sending |
| Dates | fa: Jalali (`fa-IR-u-ca-persian`), for example `۲۷ آذر ۱۴۰۵`. en: `18 Dec 2026`. The API always uses ISO UTC. Display uses the user's time zone (default `Asia/Tehran` for fa) |
| Money | IRR is shown as **Toman** (amount ÷ 10), for example `۱۲٬۵۰۰٬۰۰۰ تومان`. EUR as `€150` or `۱۵۰ یورو` |
| Content | Articles are separate per locale (authored natively). Services, FAQ and taxonomy have `_fa` and `_en` fields. Directory records are in English, with an optional `note_fa` shown prominently on Persian pages |
| Typography | Persian line height 1.75. No justified text, italics or letter-spacing on Persian |
| SEO | Per-locale `<title>` and description, `hreflang="fa"`, `hreflang="en"` and `x-default` (fa). Canonical URL per locale |

## 7. Forms and validation
- Validation is client-side (zod) and server-side (Pydantic). Server error `details[].field` maps onto form fields.
- Error messages come from i18n keys, using the error `code` from the API, never raw server English.
- Validation runs on blur and on submit. The first invalid field gets focus after a failed submit.
- Required fields are marked with `*` and the label text. Helper text sits under the field.
- Long forms (profile, applications) use autosave drafts or clear "Save" bars. Unsaved-changes guard on navigation.
- Uploads show limits up front (10 MB; PDF, DOC, DOCX, TXT, JPG, PNG), a progress bar, and clear errors (`file_too_large`, `file_type_not_allowed`).
- Destructive actions (delete, cancel order, reject payment) need a ConfirmDialog.

## 8. States
Every data view defines a **loading** state (skeleton), an **empty** state (illustration-free, with one helpful CTA), an **error** state (retry), and a **no permission** state. Directory searches with no results suggest removing filters and offer a free consultation.

## 9. Accessibility
Semantic landmarks, one `h1` per page, visible focus ring (`primary-500`, 2 px), keyboard-operable menus, dialogs and filters, `aria-live` for toasts, alt text required for CMS images, `prefers-reduced-motion` respected, touch targets ≥ 44 px.

## 10. Open questions
- Brand name, logo and final palette (the current palette is a proposal).
- Founder photography and bio content for the About and Home pages.
- Whether a dark theme is wanted later.
