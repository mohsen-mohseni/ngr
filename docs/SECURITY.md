# Security

Baseline target: **OWASP ASVS Level 1**, with Level 2 controls for authentication and for student documents. Items marked **(assumption — pending founder review)** are Claude decisions.

## 1. Authentication

| Control | Implementation |
|---|---|
| Credentials | Email and password. Minimum 8 characters, max 128. Common or breached-password check against a small built-in list. Passwords hashed with **bcrypt** (cost 12) |
| Email verification | Single-use token (random 32 bytes, **stored as SHA-256 hash**), valid 48 h. Unverified users can't order or pay **(assumption — pending founder review)** |
| Password reset | Single-use hashed token, valid 1 h. `forgot-password` always returns 204, so it can't be used to check whether an account exists. A successful reset revokes all refresh tokens |
| Access token | JWT (HS256, `SECRET_KEY`), **15 min**. Claims: `sub`, `roles`, `iat`, `exp`, `jti`, `type=access`. Delivered in an httpOnly cookie, and also in the response body for API clients |
| Refresh token | Opaque random token, **30 days**, stored hashed in `refresh_tokens` with user agent and IP. **Rotated on every use.** Reuse of a rotated token revokes the whole token family (theft detection). Cookie path is restricted to `/api/v1/auth` |
| Cookies | `HttpOnly` (access, refresh), `Secure` in production (`COOKIE_SECURE`), `SameSite=Lax`, optional `COOKIE_DOMAIN` |
| CSRF | Double-submit: a `csrf_token` cookie (not httpOnly) must match the `X-CSRF-Token` header on unsafe methods when authentication comes from cookies. Bearer-header requests are exempt |
| Rate limiting | In-process limiter, single backend instance. Login: 10 per 15 min per IP+email. Forgot-password and resend-verification: 5 per hour per email. Leads: 5 per hour per IP. Register: 10 per hour per IP. Returns `429 rate_limited` |
| Session management | Logout revokes the current refresh token. Password change and reset revoke all of them. Deactivating a user rejects their tokens on the next request (user loaded per request) |
| Account enumeration | Login errors are generic (`invalid_credentials`). Registration returns `email_taken`; this is accepted for UX **(assumption — pending founder review)** |

## 2. Authorization
- Role guards (`require_roles`) at router level. **Ownership checks in the service layer** for every student, mentor and order resource (see `USER_ROLES.md`).
- Object access is never decided by the frontend. IDs are integers, so every lookup is scoped (`WHERE owner_id = :me`, or an assignment check). Tests assert 403/404 for cross-user access (IDOR).
- Out-of-scope resources return **404** where revealing that they exist would leak information, for example another student's order.
- Admin-only fields (`is_published`, `email_hidden`, `private_notes`) are excluded from public and student schemas by separate Pydantic response models.

## 3. Input validation and output encoding
- Pydantic v2 schemas on every request, with length limits on all strings. Enums are validated.
- ORM and bound parameters only. Full-text search input is sanitized of boolean-mode operators before `MATCH … AGAINST`.
- Markdown (articles, messages) is rendered on the frontend with a sanitizer: no raw HTML, `rel="noopener nofollow"` on links.
- CSV import: size limit (5 MB), row limit (10k), and formula-injection-safe export (cells starting with `= + - @` are prefixed).

## 4. File upload safety
| Control | Value |
|---|---|
| Max size | `MAX_UPLOAD_MB` (default 10), also enforced at nginx (`client_max_body_size`) |
| Allowed types | pdf, doc, docx, txt, jpg, png. Checked by extension **and** magic bytes (content sniffing), not by the client's `Content-Type` |
| Storage | Random UUID filenames under `UPLOAD_DIR` (outside the web root, not served by nginx). Original filename kept only as metadata |
| Download | Only through `/documents/{id}/download` after an authorization check. `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff` |
| Public media | Admin-only upload to `MEDIA_DIR` (images only), re-validated. SVG is not allowed |
| Malware scanning | Not in MVP. ClamAV can be added later as a separate container, with founder approval |

## 5. Data protection and privacy
- **Personal data collected:** name, email, phone, residence, education, test scores, documents (CV, SOP, transcripts), payment receipts, messages. Only what the service needs.
- **Consent:** registration requires accepting the Terms and the Privacy Policy. The timestamp and version are stored.
- **In transit:** TLS 1.2+ everywhere (nginx with certbot). HSTS in production.
- **At rest:** documents on a server volume with restricted permissions. Encryption at rest relies on the VPS disk or provider. App-level encryption is not in MVP **(assumption — pending founder review)**.
- **Account deletion:** the user requests it, and the admin runs **anonymize**:
  - name, email (`deleted-{id}@invalid`), phone, profile, educations, scores, applications, saved items and notifications are removed or blanked;
  - the user's documents are deleted from disk;
  - all tokens are revoked;
  - orders, payments and receipts are kept (financial records) but de-identified;
  - messages are kept with the sender shown as "Deleted user".
- **Retention (assumption — pending founder review):**
  - inactive unpaid accounts: kept until deletion is requested;
  - documents of completed orders: kept 24 months, then deletable by a job (not in MVP);
  - audit logs: 24 months;
  - leads: 12 months;
  - backups: 30 days.
- **Applicable law:** the business is registered in Iran. Diaspora users in the EU or UK may expect GDPR-like rights; the deletion and export-on-request processes cover the essentials. The founder must supply the privacy policy text.

## 6. Professor data (legal note)
- Only data that is **publicly available from official sources** (university pages, lab sites) is entered, with a `source_url` and `last_verified_at` on each record.
- Professor emails are personal data under GDPR for EU-based academics. Mitigations:
  - emails are shown **only to logged-in users** and are not in public API responses, sitemaps or JSON-LD;
  - an `email_hidden` flag can remove an email entirely;
  - an honored **removal request** process (contact form → admin hides or deletes the record);
  - no bulk export of emails.
- No scraping. Content is summarized, not copied wholesale (copyright). Publications are linked (Google Scholar), not copied.

## 7. Payments
- No card data ever touches the platform. Zarinpal hosts the card page.
- Callback verification is server-to-server. The amount is compared with the stored order total. The payment row is locked (`FOR UPDATE`) so the operation is idempotent. The `Status` query parameter is never trusted alone.
- Manual payments need an admin approval, which is audit-logged.

## 8. Audit logging
- The `audit_logs` table records: actor, action (`create`, `update`, `delete`, `approve_payment`, `anonymize_user`, `role_change`, …), entity type and id, a summary of changed fields (secrets excluded), IP, user agent and time.
- It covers all admin writes, mentor item and session changes, auth security events (password reset, token-reuse detection) and anonymizations.
- Append-only: no update or delete endpoints exist.

## 9. Secrets and configuration
- All secrets come from environment variables. `.env` is never committed; `.env.example` documents the keys with placeholder values.
- The app **refuses to start in production** when `SECRET_KEY` is the default or shorter than 32 characters, when `COOKIE_SECURE=false`, or when `FIRST_ADMIN_PASSWORD` is the default.
- Use separate secrets per environment. Rotating `SECRET_KEY` invalidates all access tokens, which is acceptable.

## 10. HTTP security headers
Set by nginx (and Next.js for page-specific ones):
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `Content-Security-Policy`: `default-src 'self'`; images from `'self' data:`; fonts self-hosted; `frame-ancestors 'none'`. Tightened per environment.
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- CORS: only `CORS_ORIGINS` (normally the same origin through nginx), with credentials.
- OpenAPI docs are disabled when `APP_ENV=production`.

## 11. Operational security
- **Backups:** daily `mysqldump` and an uploads-volume archive, kept 30 days, with a copy stored **off the server**. Backups are sensitive (they contain documents), so store them encrypted (`gpg` or age) **(assumption — pending founder review)**. See `DEPLOYMENT.md`.
- **Server:** SSH keys only, firewall open only for 22/80/443, automatic security updates. MySQL is not exposed publicly.
- **Dependencies:** pinned versions, Dependabot or Renovate, `pip-audit` and `npm audit` in CI.
- **Logging:** structured JSON logs with a request id. No passwords, tokens or document contents in logs. Emails are partially masked in auth logs.
- **Incident response:** revoke all sessions (bulk refresh-token revoke through the CLI), rotate secrets, restore from backup, notify affected users.

## 12. Open questions
- Hosting location (an Iranian datacenter vs abroad) affects data residency and access.
- Privacy policy, terms and refund-policy texts.
- Whether backup encryption keys are held by the founder only.
