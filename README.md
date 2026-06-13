# PrimePOS

A full-stack clinic management POS system for managing patients, appointments, OPD visits, billing, lab tests, inventory, payroll, expenses, and more.

Built as a modern React + Express + PostgreSQL application with a clean monorepo layout and automated CI/CD deployment.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Repository Structure](#repository-structure)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Database](#database)
- [Build & Production](#build--production)
- [Deployment](#deployment)
- [CI/CD](#cicd)
- [Troubleshooting](#troubleshooting)
- [License](#license)

---

## Features

- Patient registration and management
- Appointments and OPD visits
- Billing, due payments, and split payments
- Lab tests, sample collections, and report generation
- Medicine and inventory management
- Doctor and payroll management
- Expenses and bank transactions
- Role-based access control
- Activity logs and notifications
- Responsive React UI with real-time updates

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite, Tailwind CSS, shadcn/ui components |
| Backend | Express 5, TypeScript |
| Database | PostgreSQL |
| ORM | Drizzle ORM + Drizzle Kit |
| Validation | Zod |
| Session | `express-session` with PostgreSQL-backed store |
| Build | esbuild (server), Vite (client) |
| Process Manager | PM2 |
| CI/CD | GitHub Actions |
| Reverse Proxy | Cloudflare Tunnel / nginx |

---

## Repository Structure

```
PrimePOS--Final/
├── primepos/                 # Main application (not part of pnpm workspace)
│   ├── client/               # React frontend source
│   ├── server/               # Express backend
│   ├── shared/               # Shared schema, permissions, notifications
│   ├── migrations/           # Hand-written SQL migrations
│   ├── script/               # Build and admin scripts
│   ├── scripts/              # Runtime migration scripts
│   ├── uploads/              # Uploaded files storage
│   ├── .env.example          # Environment template
│   ├── deploy.sh             # Manual backup + deploy script
│   ├── ecosystem.config.cjs  # PM2 configuration
│   ├── start.cjs             # Production entry point
│   └── vite.config.ts        # Vite configuration
│
├── artifacts/                # Workspace deployable apps
│   ├── api-server/           # Minimal Express API scaffold
│   └── mockup-sandbox/       # UI mockup playground
│
├── lib/                      # Workspace shared libraries
│   ├── api-spec/             # OpenAPI spec
│   ├── api-client-react/     # Generated React Query client
│   ├── api-zod/              # Generated Zod schemas
│   └── db/                   # Drizzle placeholder package
│
├── scripts/                  # Local development helper scripts
│   ├── start-local-postgres.sh
│   ├── stop-local-postgres.sh
│   ├── reset-local-db.sh
│   └── dev.sh
│
├── .github/workflows/        # GitHub Actions
│   ├── deploy-app.yml
│   └── pr-check.yml
│
├── LOCAL_SETUP.md            # Detailed local dev guide
├── DEPLOY.md                 # Detailed deployment guide
└── README.md                 # This file
```

---

## Quick Start

### Prerequisites

- Node.js (the project targets Node 20 types; Node 24 may crash during production build locally)
- pnpm (`npm install -g pnpm`)
- PostgreSQL client tools (`initdb`, `pg_ctl`, `psql`)

### 1. Install pnpm

```bash
npm install -g pnpm
```

### 2. Start local PostgreSQL

A local PostgreSQL cluster is managed under `.postgres/`:

```bash
./scripts/start-local-postgres.sh
```

For first-time initialization, see [LOCAL_SETUP.md](LOCAL_SETUP.md).

### 3. Install dependencies

```bash
cd primepos
npm install
```

### 4. Configure environment

```bash
cp .env.example .env
```

Local defaults (already created if you ran the setup scripts):

```env
DATABASE_URL=postgresql://primepos:Primepos%40Local123@localhost:5433/primepos
SESSION_SECRET=local-dev-secret-change-me-in-production
PORT=5010
```

### 5. Push database schema

```bash
npx drizzle-kit push --force
```

### 6. Run due migration

```bash
node scripts/run-due-migration.js
```

### 7. Create super admin

```bash
npx tsx script/create-super-admin.ts
```

Default credentials:

- Email: `admin@primeclinic24.com`
- Password: `PrimePos2233@@##`

### 8. Start dev server

```bash
npm run dev
```

Open `http://localhost:5010`.

Or use the convenience script from the repo root:

```bash
./scripts/dev.sh
```

---

## Configuration

Create `primepos/.env` from `primepos/.env.example`:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `SESSION_SECRET` | Yes | Long random secret for session cookies |
| `PORT` | No | Server port (default `5000`, recommended `5010`) |
| `BASE_PATH` | No | Subpath if proxied under a path (e.g. `/primepos`) |
| `NODE_ENV` | No | `development` or `production` |

**Tip:** URL-encode special characters in the password, e.g. `@` becomes `%40`.

---

## Database

- Schema source: `primepos/shared/schema.ts`
- Drizzle config: `primepos/drizzle.config.ts`
- Output directory: `primepos/migrations/`

Common commands:

```bash
# Push schema changes (dev only)
npx drizzle-kit push --force

# Run due-management migration
node scripts/run-due-migration.js

# Reset local DB from scratch
./scripts/reset-local-db.sh
```

---

## Build & Production

```bash
npm run build
```

Produces:

- `primepos/dist/index.cjs` — bundled Express server
- `primepos/dist/public/` — built React static assets

Start in production:

```bash
npm start
```

Or with PM2:

```bash
pm2 start ecosystem.config.cjs
pm2 save
```

---

## Deployment

The application is deployed to a VPS and served behind a Cloudflare tunnel.

- Live domain: `https://app.primeclinic24.com`
- VPS path: `/var/www/primepos-app/primepos`
- VPS port: `5012`
- PM2 app name: `primepos-app`

For one-time VPS setup and Cloudflare tunnel configuration, see [DEPLOY.md](DEPLOY.md).

---

## CI/CD

GitHub Actions workflows are located in `.github/workflows/`:

| Workflow | File | Trigger |
|----------|------|---------|
| Deploy to VPS | `deploy-app.yml` | Push to `main` changing `primepos/**`, or manual dispatch |
| PR Check | `pr-check.yml` | Pull requests and pushes to `main` changing `primepos/**` |

Required GitHub secrets:

| Secret | Description |
|--------|-------------|
| `SSH_PRIVATE_KEY` | Private SSH key authorized on the VPS |
| `DEPLOY_HOST` | VPS IP or hostname (e.g. `38.47.35.16`) |
| `DEPLOY_USER` | SSH user on the VPS (e.g. `admin93`) |

The deploy workflow performs:

1. `git fetch origin main && git reset --hard origin/main`
2. `npm ci`
3. `npm run build`
4. `npx drizzle-kit push --force`
5. `node scripts/run-due-migration.js`
6. `pm2 restart primepos-app`
7. Health check on `http://localhost:5012/api/auth/me`

---

## Troubleshooting

### Local production build crashes

`npm run build` may crash on Node 24 with a V8 fatal error. The same build works on the VPS and in CI (Node 20). For local development, use `npm run dev`.

### Database connection errors

- Ensure PostgreSQL is running: `./scripts/start-local-postgres.sh`
- Check `DATABASE_URL` and URL-encode special characters
- Verify the database and user exist: `./scripts/reset-local-db.sh`

### 404 on API routes behind a proxy

Ensure the reverse proxy forwards the full path to the Node app:

```nginx
location / {
  proxy_pass http://127.0.0.1:5012;
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
}
```

### Sessions lost after restart

Make sure `SESSION_SECRET` is set and never changes. Sessions are stored in PostgreSQL.

---

## License

MIT
