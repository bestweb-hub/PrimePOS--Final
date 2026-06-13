#!/usr/bin/env bash
# Drop and recreate the local PrimePOS database, push the schema, run the due
# migration, and recreate the default super admin.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT/primepos/.env"

cd "$ROOT"

# Load environment variables from primepos/.env.
if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck source=/dev/null
  . "$ENV_FILE"
  set +a
else
  echo "Error: $ENV_FILE not found." >&2
  exit 1
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Error: DATABASE_URL is not set in $ENV_FILE." >&2
  exit 1
fi

# Make sure Postgres is running.
bash "$ROOT/scripts/start-local-postgres.sh"

# Parse the connection string into discrete parts using Node (handles
# percent-encoded characters like @ in the password) and source the result.
# shellcheck source=/dev/null
source <(node "$ROOT/scripts/parse-db-url.cjs")

echo "Resetting local database: $DB_NAME on $DB_HOST:$DB_PORT"

PGPASSWORD="$DB_PASS" psql \
  -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d postgres \
  -c "DROP DATABASE IF EXISTS \"$DB_NAME\";" \
  -c "CREATE DATABASE \"$DB_NAME\";"

cd "$ROOT/primepos"

echo "Pushing Drizzle schema..."
npx drizzle-kit push --force

echo "Running due management migration..."
node scripts/run-due-migration.js

echo "Creating super admin..."
npm run create:super-admin

echo "Local database reset complete."
echo "Login: admin@primeclinic24.com / PrimePos2233@@##"
