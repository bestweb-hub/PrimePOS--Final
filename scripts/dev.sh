#!/usr/bin/env bash
# Start the local PostgreSQL cluster if needed, then run the PrimePOS dev server.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

bash "$ROOT/scripts/start-local-postgres.sh"

echo "Starting PrimePOS dev server..."
cd "$ROOT/primepos"
npm run dev
