# User Roles and Access Control

## 1. Roles

| Role | Who | Assigned by |
|---|---|---|
| **Visitor** | Anyone not logged in (an implicit role, not stored) | – |
| **Student** | Registered applicant | Automatically at registration |
| **Mentor** | Consultant delivering services. Today: the founder | Admin |
| **Admin** | Platform operator. Today: the founder | Admin, or the first admin via CLI seed |

- A user can hold **several roles**. The founder's account has `admin` and `mentor`.
- Roles are stored in a `user_roles` table. Permissions are a **fixed role → capability mapping in code**, not a database permission editor, because that fits a one-person operation.
- *Content Manager*, *Super Admin* and *Professor* roles are intentionally omitted. New roles can be added later by extending the mapping, with no schema change.

## 2. Ownership rules

| Rule | Definition |
|---|---|
| **Own** | The record's `user_id` or `owner_id` is the caller (student data, documents, applications, saved items, notifications) |
| **Assigned** | The order's `mentor_id` is the caller. A mentor's access to a student comes only through at least one assigned order |
| **Participant** | The order's student, the assigned mentor, or an admin. Applies to the message thread, order documents and sessions |
| **Uploader** | Whoever uploaded the document (can delete it) |

Every rule is enforced in the backend service layer. The frontend only hides what the user can't use.

## 3. Access-control matrix

Legend:
- **C/R/U/D**: create, read, update, delete.
- **own**: only their own records.
- **asg**: only assigned orders or students.
- **pub**: only published records.
- **–**: no access.

### 3.1 Public and directory
| Resource | Visitor | Student | Mentor | Admin |
|---|---|---|---|---|
| Services and packages (active) | R | R | R | CRUD (incl. inactive) |
| Articles, pages, FAQ | R pub | R pub | R pub | CRUD |
| Testimonials | R pub | R pub | R pub | Moderate |
| Universities, programs, positions | R pub | R pub | R pub | CRUD and import |
| Professors (without email) | R pub | R pub | R pub | CRUD and import |
| Professor email | – | R (unless `email_hidden`) | R | R/U |
| Countries, research fields | R | R | R | CRUD |
| Leads (contact, free consultation) | C | C | C | R/U |
| Public settings and payment instructions | R | R | R | – (managed under Settings) |

### 3.2 Account and profile
| Resource | Visitor | Student | Mentor | Admin |
|---|---|---|---|---|
| Register, login, password reset | ✓ | – | – | – |
| Own account (`/auth/me`) | – | R/U | R/U | R/U |
| Request account deletion | – | own | own | – |
| Student profile, educations, test scores | – | CRUD own | R asg | R |
| Saved items | – | CRUD own | – | – |
| Applications, checklist, contacts | – | CRUD own | R asg | R |
| Notifications | – | R/U own | R/U own | R/U own |

### 3.3 Commerce
| Resource / action | Student | Mentor | Admin |
|---|---|---|---|
| Create order (direct purchase) | own (profile complete) | – | – |
| View order | own | asg | all |
| Cancel order | own, while `pending_payment` | – | all (cancel or refund) |
| Assign or reassign mentor | – | – | ✓ |
| Service request: create, cancel | own | – | – |
| Service request: quote, reject | – | – | ✓ |
| Validate coupon | ✓ | – | – |
| Coupons CRUD | – | – | ✓ |
| Pay (Zarinpal, manual) | own | – | – |
| Payments list | own | – | all |
| Approve, reject or refund payment | – | – | ✓ |
| Order item: start or deliver | – | asg | ✓ (status override, revision limit) |
| Order item: confirm completion | own | – | ✓ |
| Review: create | own, item completed | – | – |
| Review: publish | – | – | ✓ |

### 3.4 Delivery
| Resource / action | Student | Mentor | Admin |
|---|---|---|---|
| Messages: read and send | own orders | asg orders | all |
| Documents: upload | own (optionally to own order) | to asg orders (owner = student) | ✓ |
| Documents: download | own, or delivered on own order | asg orders | all |
| Documents: delete | uploaded by self | uploaded by self | all |
| Sessions: list | own | asg | all |
| Sessions: create or update (time, link, status, summary) | – | asg | ✓ |
| Session private notes | – | asg (R/U) | R/U |
| Mentor dashboard and student view | – | asg | – (admin uses admin views) |

### 3.5 Administration
| Resource | Admin only |
|---|---|
| Users: list, create (incl. mentors), roles, deactivate, anonymize | ✓ |
| Deletion requests | ✓ |
| Directory CRUD, CSV import, stale filter | ✓ |
| CMS: articles, pages, FAQ, media | ✓ |
| Leads inbox | ✓ |
| Site settings (incl. default mentor, payment instructions) | ✓ |
| Stats dashboard | ✓ |
| Audit log (read only; no one can edit or delete it) | ✓ |

## 4. Special rules
- **Unverified email:** can log in and complete the profile, but can't create orders, service requests or payments (`email_not_verified`). **(assumption — pending founder review)**
- **Deactivated user** (`is_active = false`): all tokens are rejected and refresh tokens revoked.
- **Last admin protection:** the last active admin can't remove their own admin role or deactivate themselves.
- **Mentor removal:** removing the mentor role doesn't reassign orders automatically. The admin dashboard flags orders without an active mentor.
- **Audit:** every admin write, and every mentor write on order items and sessions, is logged as actor, action, entity, diff summary, IP and time.
