#!/usr/bin/env bash
# Start the local PostgreSQL cluster used for PrimePOS development.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGDATA="$ROOT/.postgres/data"
PGLOG="$ROOT/.postgres/postgres.log"

mkdir -p "$PGDATA" "$(dirname "$PGLOG")"

# Find pg_ctl (Debian/Ubuntu keeps it out of PATH).
PG_CTL="$(command -v pg_ctl || true)"
if [[ -z "$PG_CTL" ]]; then
  PG_CTL="$(ls /usr/lib/postgresql/*/bin/pg_ctl 2>/dev/null | head -n1 || true)"
fi

if [[ -z "$PG_CTL" || ! -x "$PG_CTL" ]]; then
  echo "Error: pg_ctl not found. Install PostgreSQL or add it to PATH." >&2
  exit 1
fi

if "$PG_CTL" -D "$PGDATA" status >/dev/null 2>&1; then
  echo "Local Postgres is already running (config: $ROOT/.postgres/postgresql.conf)"
  exit 0
fi

echo "Starting local Postgres cluster..."
echo "  data: $PGDATA"
echo "  log:  $PGLOG"
echo "  port: 5433"

"$PG_CTL" -D "$PGDATA" -l "$PGLOG" -w start

echo "Local Postgres started on port 5433."
