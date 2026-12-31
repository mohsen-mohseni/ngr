# Feature Inventory

Priorities:
- **P0**: required for launch.
- **P1**: in MVP scope; can ship shortly after launch if needed.
- **P2**: nice to have.

Release:
- **MVP**: in the first release.
- **Later**: planned after MVP.
- **Not planned**: explicitly excluded for now.

Items marked **(A)** are Claude's assumptions, pending founder review.

## 1. Public website
| Feature | Release | Priority | Notes |
|---|---|---|---|
| Bilingual routing `/fa`, `/en`, language switcher | MVP | P0 | fa is the default |
| Home page (hero, services, featured directory, testimonials, CTA) | MVP | P0 | |
| About page (founder personal brand) | MVP | P0 | CMS page `about` |
| Services list and service detail | MVP | P0 | |
| Pricing page | MVP | P1 | Generated from the catalog |
| Articles list and detail (per locale, linked translations) | MVP | P0 | Markdown body |
| FAQ | MVP | P1 | |
| Testimonials (from approved reviews) | MVP | P1 | |
| Contact form | MVP | P0 | Creates a lead |
| Free consultation request | MVP | P0 | Lead with degree and field |
| Legal pages (terms, privacy, refund) | MVP | P0 | Texts supplied by the founder |
| SEO: SSR, metadata, hreflang, sitemap.xml, robots.txt, JSON-LD | MVP | P0 | |
| Dark theme | Later | P2 | **(A)** |

## 2. Academic directory
| Feature | Release | Priority | Notes |
|---|---|---|---|
| Universities list and detail | MVP | P0 | |
| Professors list, filters and detail | MVP | P0 | Email for logged-in users only |
| PhD positions list, filters and detail (open or closed by deadline) | MVP | P0 | |
| Master's and PhD programs list, filters and detail | MVP | P0 | |
| Two-level bilingual research-field taxonomy | MVP | P0 | |
| Full-text search (MySQL FULLTEXT) | MVP | P0 | |
| View counters (for "most viewed") | MVP | P2 | |
| Admin CSV import with dry run | MVP | P1 | universities, professors, positions, programs |
| Stale-record filter (`last_verified_at`) | MVP | P1 | |
| Student-suggested professors and positions | Later | P2 | Moderated queue |
| Professor profile claiming | Not planned | – | |
| Web scraping or automated collection | Not planned | – | Legal and fragility concerns |
| Stored publication lists | Not planned | – | Link to Google Scholar instead |

## 3. Accounts
| Feature | Release | Priority | Notes |
|---|---|---|---|
| Email/password register and login | MVP | P0 | |
| Email verification | MVP | P0 | |
| Password reset and change | MVP | P0 | |
| Refresh-token sessions, logout, revocation | MVP | P0 | |
| Locale preference | MVP | P1 | |
| Account deletion request → admin anonymize | MVP | P1 | **(A)** |
| Phone/OTP verification | Later | P2 | Needs an SMS provider |
| Social login | Later | P2 | Google is often blocked in Iran |

## 4. Student dashboard
| Feature | Release | Priority | Notes |
|---|---|---|---|
| Profile intake (education, test scores, targets, CV) | MVP | P0 | Required before purchase |
| Saved items (professors, positions, programs) | MVP | P1 | |
| Application tracker: status pipeline, deadlines, priority | MVP | P1 | **(A)** |
| Application checklist (with linked documents) | MVP | P1 | **(A)** |
| Supervisor contact log | MVP | P1 | **(A)** |
| Document library | MVP | P0 | |
| Orders, order detail, item progress | MVP | P0 | |
| Service requests | MVP | P0 | |
| Payments history and receipt | MVP | P0 | |
| Sessions list | MVP | P1 | |
| Notifications center | MVP | P1 | |
| Deadline calendar view | Later | P2 | |
| IELTS/TOEFL progress tracker | Later | P2 | |

## 5. Commerce
| Feature | Release | Priority | Notes |
|---|---|---|---|
| Services and packages (bundles with quantities) | MVP | P0 | |
| IRR and optional EUR prices | MVP | P0 | **(A)** EUR optional |
| Direct purchase for simple services | MVP | P0 | |
| Request → quote → pay for packages | MVP | P0 | |
| Coupons | MVP | P2 | **(A)** |
| Zarinpal gateway | MVP | P0 | Needs merchant registration |
| Manual transfer with receipt and admin verification | MVP | P0 | |
| Printable receipt | MVP | P1 | |
| Order expiry (unpaid) and package validity | MVP | P1 | |
| Refund recording | MVP | P1 | Money returned off-platform |
| Partial payments or instalments | Later | P2 | |
| Subscriptions | Not planned | – | |
| International card gateway (Stripe etc.) | Not planned | – | Business registered in Iran |

## 6. Mentoring
| Feature | Release | Priority | Notes |
|---|---|---|---|
| Admin assigns mentor; default mentor auto-assign | MVP | P0 | |
| Order message thread with attachments | MVP | P0 | |
| Deliver revision (limit per item) | MVP | P0 | |
| Student confirmation and auto-confirm | MVP | P1 | **(A)** 7 days |
| Session scheduling with external meeting link | MVP | P1 | **(A)** |
| Session summary (shared) and private notes | MVP | P1 | |
| Session reminders 24 h before | MVP | P1 | **(A)** |
| Mentor dashboard and student read-only view | MVP | P0 | |
| Reviews → testimonials | MVP | P1 | |
| Mentor availability or booking calendar | Later | P2 | |
| Calendar sync (Google/ICS) | Later | P2 | |
| Video meeting integration | Not planned | – | |
| Mentor payouts or commissions | Later | P2 | Only if mentors are hired |

## 7. Notifications
| Feature | Release | Priority | Notes |
|---|---|---|---|
| In-app notifications | MVP | P0 | |
| Transactional email (SMTP), localized | MVP | P0 | |
| Scheduled jobs (reminders, auto-confirm, expiry) | MVP | P1 | |
| SMS | Later | P2 | |
| Telegram bot / WhatsApp | Later | P2 | Only contact links in MVP |

## 8. Administration
| Feature | Release | Priority | Notes |
|---|---|---|---|
| Stats dashboard | MVP | P1 | |
| Users and roles | MVP | P0 | |
| Orders, requests, payments | MVP | P0 | |
| Services, packages, coupons | MVP | P0 | |
| Directory CRUD | MVP | P0 | |
| CMS: articles, pages, FAQ, reviews, media | MVP | P0 | |
| Leads inbox | MVP | P0 | |
| Site settings | MVP | P0 | |
| Audit log | MVP | P1 | |
| Exportable reports (CSV) | Later | P2 | |
| Fine-grained permission editor | Not planned | – | Fixed roles are enough |

## 9. AI
| Feature | Release | Notes |
|---|---|---|
| AI feedback, matching, scoring | Not planned | The founder decided against it (Phase 1) |
