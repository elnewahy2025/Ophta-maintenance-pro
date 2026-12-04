# IrisOps — Ophthalmic Device Management

IrisOps is a production-oriented clinical engineering / CMMS workspace for ophthalmic clinics, imaging suites, and surgical centers. It covers the full lifecycle of maintenance operations: asset registry, corrective and preventive work, calibration, spare parts, vendors and contracts, compliance, team competency, audit trail, analytics, and role-based access.

It is a self-hosted Next.js application backed by SQLite. Every workspace record, user account, session, preference, and audit event is stored on the server. There is no browser `localStorage` persistence and no demo-only authentication path.

## Highlights

- **Server-side persistence** — SQLite in WAL mode with versioned SQL migrations, foreign keys, and transactional writes.
- **Real authentication** — email and password sign-in with `scrypt` password hashing, opaque DB-backed session tokens, HttpOnly cookies, login rate limiting, and a first-run setup flow.
- **Server-enforced RBAC** — Admin, Manager, Technician, and Viewer permissions are checked on every command, not only in the UI.
- **Tamper-evident audit trail** — every mutation and sign-in appends a SHA-256 hash-chained audit event. Administrators and managers can verify the chain over HTTP.
- **Validated command API** — all writes go through one Zod-validated endpoint that rejects unknown fields and enforces role rules.
- **Per-user preferences** — theme, density, active site, and default work-order view are stored per account; organization settings are stored separately.
- **Operational tooling** — migration, sample-data seeding, SQLite/JSON backups, a health endpoint, and Docker deployment files.

## Modules

### Dashboard
Fleet uptime, open and critical work orders, PM compliance, MTTR, spend, SLA breaches, low stock, expiring contracts and warranties, upcoming PMs, fault queue, workload, and recent activity — scoped by active site.

### Work Orders
List and board views, status/priority filters, assignment, SLA clocks, overdue detection, CSV export, and a detail workspace with checklist execution, parts and cost, activity history, and electronic sign-off.

### Assets
Searchable registry with list and card views, QR labels, lifecycle status, criticality, location, warranty and contract links, and per-device detail pages covering service history, calibration records, and documents.

### Preventive Maintenance
Schedule and calendar views, OEM-aligned frequencies, due/overdue forecasting, technician workload, one-click PM completion, and generation of work orders from schedules.

### Fault Reports
Clinical fault intake with severity triage, an inbox and Kanban board, fault trend analytics, one-click conversion into a work order, and a full report drawer with status history.

### Calibration
Register of calibration events and certificates, due-soon and failed/adjusted views, traceability information, result recording, and next-due forecasting.

### Spare Parts & Inventory
SKU-level stock, reorder points, out-of-stock warnings, inventory value, stock adjustments, receiving, supplier links, and bulk purchase-order receiving.

### Vendors & Contracts
Vendor directory and scorecards, AMC/warranty contract register, renewal workflow, contract detail drawer, linked assets, and performance metrics.

### Team & Skills
Roster, workload distribution, skills matrix, certification expiry tracking, member profiles, and new-member intake.

### Compliance & Governance
Regulatory document register, CAPA and recall tracking, training records, readiness scoring, document ownership and review cycles, and exportable evidence.

### Audit Trail
Chronological timeline and register of every change, actor-level activity summaries, server-side chain verification, filtering, and CSV export.

### Reports & Analytics
Executive, maintenance, financial, and reliability views with KPI cards, trend charts, spend breakdowns, downtime analysis, SLA adherence, and CSV export.

### Settings
Organization profile, user administration, clinical sites, theme and density preferences, default site scope, regional formats, notification and escalation rules, SLA targets, the role matrix, record counts, admin backup export, and sample-data restore.

## Stack

- Next.js 16 (App Router) and React 19
- TypeScript
- Tailwind CSS
- SQLite via `better-sqlite3`
- Zod command and input validation
- Custom SVG icon set and charts (no chart or icon dependencies)

## Requirements

- Node.js 22+
- A writable data directory for the SQLite database
- For Docker: Docker Engine and Docker Compose

No PostgreSQL, Redis, or external object storage is required. SQLite is appropriate for a single-node deployment; run one application replica per database file.

## Local development

```bash
cd irisops
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:3100](http://localhost:3100). The first visit redirects to `/setup`, where you create the first administrator and optionally load the sample ophthalmic dataset.

### Optional sample data and demo accounts

```bash
npm run db:seed          # load sample operations; create demo users if none exist
npm run db:reset         # replace operational records with the sample dataset
```

Demo account credentials are generated at random and written to `data/demo-credentials.txt` (gitignored, mode `0600`). Sign in, change the passwords, then delete that file. Set `IRISOPS_DEMO_PASSWORD` to use one known password for all demo accounts.

| Account | Role |
| --- | --- |
| `admin@irisops.local` | Admin |
| `manager@irisops.local` | Manager |
| `tech@irisops.local` | Technician |
| `viewer@irisops.local` | Viewer |

## Production build

```bash
npm ci
npm run build
npm start
```

The production build uses webpack because Turbopack output was unstable in the deployment environment tested. `npm run build:turbo` is available for experimentation. The Docker build enables the standalone output with `IRISOPS_STANDALONE=1`; a local build keeps the standard output so `npm start` runs without the standalone warning.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `IRISOPS_DATA_DIR` | No | Directory for `irisops.db` and backups. Defaults to `./data`. |
| `IRISOPS_BACKUP_DIR` | No | Output directory for `npm run db:backup`. Defaults to `$IRISOPS_DATA_DIR/backups`. |
| `IRISOPS_INSECURE_COOKIES` | No | Set to `1` only for plain-HTTP testing. Leave unset behind HTTPS so cookies are `Secure`. |
| `IRISOPS_DEMO_PASSWORD` | No | Shared password for `npm run db:seed`. Otherwise random passwords are generated. |
| `PORT` | No | Port used by the standalone server and Docker health check. Docker sets `3100`. |

## Database and migrations

The database is created automatically on first use and migrations are applied on boot from `db/migrations`.

```bash
npm run db:migrate       # open the database, apply pending migrations, list applied files
```

Schema overview:

- `sites`, `vendors`, `contracts`, `team_members`, `devices`, `work_orders`, `pms`, `calibrations`, `parts`, `tickets`, `compliance_docs`, `notifications`
- `users`, `sessions`, `user_preferences`, `notification_reads`
- `audit_events` (append-only, hash-chained), `login_attempts`, `app_settings`, `schema_migrations`

The database file and WAL files live under `IRISOPS_DATA_DIR`. The directory is created with mode `0700` and the database with mode `0600` where the platform supports it.

## Backups and restore

```bash
npm run db:backup
```

This writes a consistent SQLite snapshot (using the SQLite backup API) and a JSON export to the backup directory. JSON exports deliberately omit password hashes and session tokens.

Restore procedure:

1. Stop the application.
2. Copy the chosen `.db` snapshot to `$IRISOPS_DATA_DIR/irisops.db`.
3. Remove stale `irisops.db-wal` and `irisops.db-shm` files if present.
4. Start the application and check `GET /api/health`.
5. Sign in and use **Settings → Data & backups** or `GET /api/audit/verify` to confirm the audit chain.

Back up with the application running; never copy the live `.db` file directly without the SQLite backup API or a filesystem snapshot.

## Docker deployment

```bash
cp .env.example .env
docker compose build
docker compose up -d
```

The service listens on port `3100` and stores data in the `irisops_data` volume mounted at `/app/data`. The container runs as a non-root user and includes a health check against `/api/health`. The image supports a read-only root filesystem except for `/app/data` and `/tmp` if you add that hardening.

For HTTPS, place a reverse proxy such as Caddy, nginx, or Traefik in front of the container and forward `X-Forwarded-Proto`. Session cookies are marked `Secure` when the forwarded protocol is HTTPS.

### Reverse proxy notes

- Forward `Host` and `X-Forwarded-For`; IrisOps uses them for origin checks and rate limiting.
- Terminate TLS at the proxy and forward `X-Forwarded-Proto: https`.
- Do not cache `/api/*` responses; they are already sent with `Cache-Control: no-store`.
- Set a reasonable request body limit (2 MB is sufficient for this app).

## Security model

- Passwords are hashed with `scrypt` (N=16384, r=8, p=1) and a random 16-byte salt.
- Session tokens are random 32-byte values; only their SHA-256 hashes are stored. Sessions expire after 8 hours, or 30 days with “Keep me signed in”.
- Cookies are `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` behind HTTPS.
- Every state-changing API call requires a session and an `x-csrf-token` header matching the session's CSRF token; `Origin` is checked against `Host`/`X-Forwarded-Host`.
- Five failed sign-ins per email/IP in 15 minutes lock further attempts; there is also a per-IP ceiling.
- RBAC is enforced in `lib/server/commands.ts` for every command. Viewers are read-only; only managers and admins can modify compliance, vendors, contracts, and teams; only admins can manage users, export full backups, or restore sample data.
- Audit events form a SHA-256 chain seeded with `GENESIS`. `GET /api/audit/verify` reports the first broken record if the chain has been modified.
- Security headers include `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, a restrictive `Permissions-Policy`, and `Cross-Origin-Opener-Policy`.

## API endpoints

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/setup` | First run only | Create the first administrator and optional sample data. |
| `POST` | `/api/auth/login` | Public | Credential sign-in. |
| `POST` | `/api/auth/logout` | Signed in | Revoke the session and record the sign-out. |
| `GET` | `/api/state` | Signed in | Full workspace state for the current user. |
| `POST` | `/api/actions` | Signed in + CSRF | Validated mutation command; returns the new state. |
| `GET` | `/api/admin/backup` | Admin | Full JSON data export. |
| `GET` | `/api/audit/verify` | Admin or Manager | Verify the audit hash chain. |
| `GET` | `/api/health` | Public | Database and migration health check. |

## Tests and checks

```bash
npm run typecheck
npm test
```

The test suite covers password hashing and verification, audit-chain integrity and tamper detection, command RBAC and persistence, and CSV formula-injection hardening. Tests use an isolated temporary data directory.

## Project structure

```
irisops/
├─ app/
│  ├─ (app)/              # Authenticated workspace routes
│  │  ├─ page.tsx         # Dashboard
│  │  ├─ assets/          # Registry and device detail
│  │  ├─ work-orders/     # Queue and work order detail
│  │  ├─ preventive/      # PM schedules and calendar
│  │  ├─ faults/          # Intake, triage board, trends
│  │  ├─ calibration/     # Calibration register
│  │  ├─ inventory/       # Spare parts and stock
│  │  ├─ vendors/         # Vendors, contracts, performance
│  │  ├─ team/            # Roster, workload, skills, certs
│  │  ├─ compliance/      # Documents, CAPA, recalls, training
│  │  ├─ audit/           # Trail, register, integrity
│  │  ├─ reports/         # Analytics workspace
│  │  └─ settings/        # Administration
│  ├─ api/                # Auth, setup, state, actions, health, backup
│  ├─ login/              # Credential sign-in
│  └─ setup/              # First-run administrator setup
├─ components/            # Shell, UI primitives, icons, charts
├─ db/migrations/         # Versioned SQL schema
├─ lib/
│  ├─ server/             # Database, auth, RBAC, commands, audit, seed
│  ├─ seed.ts             # Sample ophthalmic dataset
│  ├─ store.tsx           # Server-backed client store
│  └─ types.ts
├─ scripts/               # migrate, seed, backup
├─ tests/                 # Node test suite
├─ Dockerfile
└─ docker-compose.yml
```

## First-run checklist

1. Set `IRISOPS_DATA_DIR` to a persistent volume and back it up on a schedule.
2. Create the administrator through `/setup`; do not ship a default production password.
3. Put the app behind HTTPS and verify session cookies are `Secure`.
4. Change or delete any demo accounts created by `npm run db:seed`.
5. Add real team members, sites, vendors, and assets, then archive or remove sample records.
6. Run `GET /api/audit/verify` and a test `npm run db:backup` before going live.
