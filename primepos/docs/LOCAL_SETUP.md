# Local Development Setup (Kali)

## Quick start

```bash
# 1. Start the local PostgreSQL cluster (no sudo needed)
./scripts/start-local-postgres.sh

# 2. Reset the DB, push schema, run migration, create super admin
cd primepos
npx drizzle-kit push --force
node scripts/run-due-migration.js
npx tsx script/create-super-admin.ts

# 3. Install dependencies and start the dev server
npm install
npm run dev
```

Open http://localhost:5010 and log in with:
- Username: `admin@primeclinic24.com`
- Password: `PrimePos2233@@##`

## Environment

`primepos/.env` is already created with:

```env
DATABASE_URL=postgresql://primepos:Primepos%40Local123@localhost:5433/primepos
SESSION_SECRET=local-dev-secret-change-me-in-production
PORT=5010
```

## Local Postgres management

```bash
./scripts/start-local-postgres.sh
./scripts/stop-local-postgres.sh
./scripts/reset-local-db.sh
```

The cluster lives in `.postgres/` at the repo root and listens on port `5433`.

## Notes

- `npm run check` currently reports TypeScript errors in `client/src/pages/*` and `server/routes.ts` / `server/storage.ts`. These are pre-existing in the source and do not block the dev server (`tsx`) or the production build (`esbuild`).
- `npm run build` on Kali with the system Node 24 package may crash inside Vite/V8. If that happens, use the dev server for development; production builds run fine on the VPS.
