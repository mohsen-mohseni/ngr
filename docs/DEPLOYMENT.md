# Deployment

## 1. Environments

| Env | Purpose | Stack |
|---|---|---|
| **development** | Local development | `compose.yaml` with the default `.env`: mysql, backend (reload), frontend (dev server), scheduler, mailpit, nginx |
| **staging** | Pre-release testing, Zarinpal sandbox | Same as production on a smaller VPS or a separate compose project **(assumption — pending founder review)** |
| **production** | Live | The same `compose.yaml` on a single VPS, with the production block of `.env` |

The hosting location (Iranian datacenter vs abroad) is **open**. It affects Zarinpal callback reachability, access for users inside Iran, and TLS/DNS providers.

## 2. Development setup

### Prerequisites
Docker and Docker Compose v2, and git. Optionally, Python 3.12, uv and Node 22 to run apps outside Docker.

### One compose file
Everything runs with Docker Compose from a single file, `compose.yaml`, at the repository root. `.env` picks the mode:

| Variable | Development | Production |
|---|---|---|
| `COMPOSE_PROFILES` | `dev` (adds mailpit) | `prod` (adds certbot) |
| `APP_ENV` | `development` | `production` |
| `BACKEND_TARGET` / `FRONTEND_TARGET` | `dev` / `dev` | `prod` / `runner` |
| `NGINX_CONF` | `dev.conf` | `prod.conf` |
| `SEED_ON_START` | `true` | `false` (seed once by hand) |
| `COOKIE_SECURE`, `SITE_URL`, `DOMAIN` | `false`, `http://localhost`, `localhost` | `true`, `https://<domain>`, `<domain>` |

**VPN clients that block Docker networks** (e.g. Cisco AnyConnect): set `NETWORK_MODE=host` together with `BIND_HOST`, `DB_HOST`, `BACKEND_HOST`, `FRONTEND_HOST` and `SMTP_HOST` set to `127.0.0.1` (see `.env.example`). Every container then uses the host network, and the services talk to each other over `127.0.0.1`.

The backend container applies migrations on every start (`RUN_MIGRATIONS`), and runs the idempotent seed when `SEED_ON_START=true`.

### First run
```bash
cp .env.example .env                       # development defaults work as-is
docker compose up --build --watch          # or ./scripts/dev-setup.sh
```
`--watch` syncs code changes into the containers (Compose `develop.watch`): uvicorn and Next.js reload automatically. Changing `pyproject.toml`, `package.json` or `next.config.ts` rebuilds the image.

| URL | Service |
|---|---|
| http://localhost | nginx → frontend (`/fa`, `/en`) and `/api` |
| http://localhost/api/docs | Swagger UI (dev only) |
| http://localhost:3000 | Next.js directly |
| http://localhost:8000 | FastAPI directly |
| http://localhost:8025 | Mailpit (captured emails) |
| 127.0.0.1:3306 | MySQL, for DB tools (bound to localhost only) |

### Everyday commands
```bash
docker compose exec backend alembic revision --autogenerate -m "describe change"
docker compose exec backend alembic upgrade head
docker compose exec backend pytest
docker compose exec frontend npm run lint && docker compose exec frontend npm test
./scripts/gen-types.sh          # regenerate packages/shared from the backend OpenAPI schema
docker compose logs -f backend
```

### Compose services
| Service | Image / build | Notes |
|---|---|---|
| `mysql` | `mysql:8.4` | utf8mb4, volume `mysql_data`, healthcheck |
| `backend` | `apps/backend/Dockerfile` (`BACKEND_TARGET`) | dev: `uvicorn --reload`; prod: 2 workers. Migrates (and optionally seeds) on start; volumes `uploads`, `media`; healthcheck |
| `scheduler` | same image as backend | `python -m app.jobs loop`; starts after the backend is healthy |
| `frontend` | `apps/frontend/Dockerfile` (`FRONTEND_TARGET`) | dev: `next dev`; prod: standalone `node server.js` |
| `nginx` | `nginx:alpine` | `infrastructure/nginx/${NGINX_CONF}`, rendered with `${DOMAIN}` |
| `mailpit` | `axllent/mailpit` (profile `dev`) | SMTP on 1025 inside the network, UI on 8025 |
| `certbot` | `certbot/certbot` (profile `prod`) | Renews certificates every 12 h |

## 3. Environment variables

### Backend
| Variable | Example | Description |
|---|---|---|
| `APP_ENV` | `development` / `staging` / `production` | Enables production safety checks and disables API docs in production |
| `SECRET_KEY` | 64 random chars | JWT signing. **Required to be strong in production** |
| `DATABASE_URL` | `mysql+pymysql://app:pass@mysql:3306/app?charset=utf8mb4` | SQLAlchemy URL |
| `CORS_ORIGINS` | `http://localhost,http://localhost:3000` | Comma-separated |
| `FRONTEND_URL` | `https://example.com` | Used in emails and payment redirects |
| `BACKEND_PUBLIC_URL` | `https://example.com` | Public origin of the API (nginx routes `/api`). Used for the Zarinpal callback URL |
| `SMTP_HOST` | `mailpit` | |
| `SMTP_PORT` | `1025` / `587` | |
| `SMTP_USER`, `SMTP_PASSWORD` | | Empty in dev |
| `SMTP_FROM` | `ApplyWithMe <no-reply@example.com>` | |
| `SMTP_TLS` | `false` / `true` | STARTTLS |
| `ZARINPAL_MERCHANT_ID` | 36-char UUID | From the Zarinpal panel |
| `ZARINPAL_SANDBOX` | `true` | Use the sandbox endpoints |
| `UPLOAD_DIR` | `/data/uploads` | Private documents (volume) |
| `MEDIA_DIR` | `/data/media` | Public media (volume, served by nginx at `/media`) |
| `MAX_UPLOAD_MB` | `10` | |
| `ACCESS_TOKEN_MINUTES` | `15` | |
| `REFRESH_TOKEN_DAYS` | `30` | |
| `COOKIE_SECURE` | `false` (dev) / `true` (prod) | |
| `COOKIE_DOMAIN` | empty | Set only if needed |
| `FIRST_ADMIN_EMAIL` | `admin@example.com` | Used by `app.cli seed` |
| `FIRST_ADMIN_PASSWORD` | strong password | Change after the first login |

### MySQL container
`MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`

### Frontend
| Variable | Example | Description |
|---|---|---|
| `API_INTERNAL_URL` | `http://backend:8000` | Server-side fetches (RSC) inside the Docker network |
| `NEXT_PUBLIC_SITE_URL` | `https://example.com` | Canonical URLs, sitemap, hreflang. The browser calls the API at the same-origin `/api/v1` |

## 4. Database migrations and seeding
- Alembic lives in `apps/backend/alembic`. Every schema change is a reviewed migration. **Never use autogenerate output unreviewed** (check FULLTEXT indexes, `use_alter` foreign keys and MySQL restrictions by hand).
- Production deploys run `alembic upgrade head` before switching traffic. Migrations must be backward-compatible with the running version (expand, then contract).
- `python -m app.cli seed` is idempotent and creates:
  - the first admin (+ mentor role) from `FIRST_ADMIN_*`;
  - default settings (brand names, order expiry 48 h, auto-confirm 7 days, empty payment instructions);
  - countries;
  - a starter two-level research-field taxonomy (fa/en);
  - sample services and a package (inactive until priced) **(assumption — pending founder review)**.

## 5. Production deployment (single VPS)

### Server baseline
Ubuntu LTS, 2 vCPU, 4 GB RAM, 60 GB SSD to start **(assumption — pending founder review)**. Docker plus the compose plugin. UFW allowing 22/80/443. SSH keys only. Unattended upgrades.

### Layout
```
/opt/applywithme/                         git checkout of this repository
├── .env                                  production values and secrets (chmod 600)
├── compose.yaml
└── infrastructure/nginx/prod.conf
/var/backups/applywithme/                 backup archives
```
Images: `backend`, `frontend` (multi-stage, Next.js `output: standalone`), plus `mysql:8.4`, `nginx:alpine` and `certbot/certbot`.

### Steps
```bash
git pull                                   # or pull pre-built images from a registry
cp .env.example .env && nano .env          # first deploy: switch to the production block, set secrets
docker compose build
docker compose up -d                        # backend runs migrations on start
docker compose exec backend python -m app.cli seed   # first deploy only (idempotent)
```

### TLS
- First issue, before nginx starts for the first time:
  `docker compose run --rm -p 80:80 --entrypoint certbot certbot certonly --standalone -d example.com -d www.example.com --agree-tos -m you@example.com`
- Renewal: a certbot container or cron job runs `certbot renew` twice a day, then `nginx -s reload`.
- nginx: redirects HTTP to HTTPS, HSTS, the security headers from `SECURITY.md`, `client_max_body_size 12m`, gzip, and long cache for `/_next/static` and `/media`.

### nginx routing
| Path | Upstream |
|---|---|
| `/api/` | `backend:8000` |
| `/media/` | static from the `media` volume |
| `/.well-known/acme-challenge/` | certbot webroot |
| `/` | `frontend:3000` |

### Zarinpal
- Register a merchant and the production domain in the Zarinpal panel (**open**: needs a business or individual merchant account).
- The callback URL is `${BACKEND_PUBLIC_URL}/api/v1/payments/zarinpal/callback`. It must be reachable from Zarinpal's servers.

## 6. Backup and recovery

| What | How | When | Retention |
|---|---|---|---|
| MySQL | `mysqldump --single-transaction --routines --triggers` → gzip | Daily at 03:00 | 30 days |
| Uploads + media | `tar` of the `uploads` and `media` volumes | Daily at 03:30 | 30 days |
| Off-site copy | `rclone` or `scp` of encrypted archives to external storage | After each backup | 30 days |

- Script: `scripts/backup.sh`, run by host cron. Archives are encrypted before leaving the server **(assumption — pending founder review)**.
- **Restore procedure:**
  1. Provision a server, copy `.env`, then `docker compose up -d mysql`.
  2. `gunzip -c db-YYYYMMDD.sql.gz | docker compose exec -T mysql mysql -u root -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"`
  3. Extract the uploads and media archives into their volumes.
  4. `alembic upgrade head`, then start the remaining services.
  5. Smoke test: health, login, download a document.
- Run a **restore drill** before launch and then quarterly. RPO 24 h, RTO 4 h **(assumption — pending founder review)**.

## 7. Logging and monitoring
- **Logs:** backend JSON logs to stdout with request id, path, status and latency; nginx access logs. The Docker `json-file` driver rotates logs (`max-size 10m`, `max-file 5`).
- **Health:** `/api/v1/health` (liveness) and `/api/v1/health/ready` (DB check) feed the Docker healthchecks.
- **Uptime:** an external uptime monitor (for example UptimeRobot) on the home page and the readiness endpoint.
- **Error tracking:** optional Sentry (or self-hosted GlitchTip) for the backend and frontend. Disabled unless a DSN is set; adding it needs founder approval as an external service.
- **Disk:** an alert at 80% usage, because uploads grow over time.

## 8. CI/CD outline (GitHub Actions)

| Workflow | Trigger | Steps |
|---|---|---|
| `backend.yml` | PR or push touching `apps/backend/**` | uv install → ruff → mypy → pytest against a **MySQL 8 service container** → `pip-audit` → build image |
| `frontend.yml` | PR or push touching `apps/frontend/**` or `packages/shared/**` | npm ci → eslint → `tsc --noEmit` → vitest → `next build` → `npm audit --omit=dev` |
| `e2e.yml` | Nightly or manual | compose up → migrate and seed → Playwright journeys |
| `deploy.yml` | Tag `v*` (manual approval) | Build and push images → SSH to the VPS → pull → migrate → `up -d` → smoke test |

Frontend and backend build and deploy independently. A backend deploy with a migration runs the migration first.

## 9. Open questions
- Hosting provider and location (Iran vs abroad), domain name, DNS provider.
- Zarinpal merchant registration and domain approval.
- SMTP provider (deliverability to Gmail and to Iranian mail providers).
- Off-site backup destination.
- Whether a staging server is affordable or staging runs on the same VPS.
