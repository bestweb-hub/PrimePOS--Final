# Local Development Setup (Kali)

This guide covers how to run the PrimePOS application locally for development.

## Prerequisites

- Node.js (the project currently pins `@types/node` to 20.x; local Node 24 can crash during `npm run build`)
- pnpm (v11.6.0 is installed locally)
- PostgreSQL client tools (`initdb`, `pg_ctl`, `psql`)

## 1. Install pnpm

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

Or download it directly:

```bash
curl -fsSL https://get.pnpm.io/install.sh | sh -
```

## 2. Start local PostgreSQL

A local cluster was already created at `.postgres/data` on port `5433`.

```bash
./scripts/start-local-postgres.sh
```

To stop it later:

```bash
./scripts/stop-local-postgres.sh
```

If the cluster has not been initialized yet, run:

```bash
./primepos/scripts/local-postgres.sh init
./scripts/start-local-postgres.sh
```

## 3. Install dependencies

```bash
cd primepos
npm install
```

## 4. Push the schema

```bash
npx drizzle-kit push --force
```

## 5. Run the due migration

```bash
node scripts/run-due-migration.js
```

## 6. Create the super admin

```bash
npx tsx script/create-super-admin.ts
```

Use the default credentials:

- Email: `admin@primeclinic24.com`
- Password: `Admin@1234`

## 7. Start the dev server

```bash
npm run dev
```

Or use the convenience script from the repo root:

```bash
./scripts/dev.sh
```

The application will be available at `http://localhost:5010`.

## Reset the local database

To completely reset the local database, schema, and super admin:

```bash
./scripts/reset-local-db.sh
```

## Known issue: local production build crashes

Running `npm run build` on local Node 24 can trigger a Node/V8 crash. The same build works fine on the VPS and in GitHub Actions (Node 20). For local development, use `npm run dev` instead.

## Environment variables

Local defaults are in `primepos/.env`:

```env
DATABASE_URL=postgresql://primepos:Primepos%40Local123@localhost:5433/primepos
PORT=5010
SESSION_SECRET=local-dev-secret-change-me-in-production
```

You can change `SESSION_SECRET` if you want stronger session security locally.
