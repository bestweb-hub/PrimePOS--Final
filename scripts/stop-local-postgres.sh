#!/usr/bin/env bash
# Stop the local PostgreSQL cluster used for PrimePOS development.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGDATA="$ROOT/.postgres/data"

PG_CTL="$(command -v pg_ctl || true)"
if [[ -z "$PG_CTL" ]]; then
  PG_CTL="$(ls /usr/lib/postgresql/*/bin/pg_ctl 2>/dev/null | head -n1 || true)"
fi

if [[ -z "$PG_CTL" || ! -x "$PG_CTL" ]]; then
  echo "Error: pg_ctl not found." >&2
  exit 1
fi

if ! "$PG_CTL" -D "$PGDATA" status >/dev/null 2>&1; then
  echo "Local Postgres is not running."
  exit 0
fi

echo "Stopping local Postgres cluster..."
"$PG_CTL" -D "$PGDATA" stop -m fast

echo "Local Postgres stopped."
