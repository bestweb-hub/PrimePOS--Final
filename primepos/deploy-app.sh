#!/bin/bash
# CI/CD deploy script for app.primeclinic24.com
# Run on the VPS from /var/www/primepos-app/primepos
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=== PrimePOS app.primeclinic24.com deploy ==="
echo "CWD: $(pwd)"
echo "Branch: $(git branch --show-current 2>/dev/null || echo 'unknown')"
echo ""

echo "[1/6] git fetch origin main && git reset --hard origin/main"
git fetch origin main
git reset --hard origin/main

echo "[2/6] npm ci"
npm ci

echo "[3/6] npm run build"
npm run build

echo "[4/6] drizzle-kit push --force"
npx drizzle-kit push --force

echo "[5/6] due management migration"
node scripts/run-due-migration.js || echo "  (migration skipped or already applied)"

echo "[6/6] pm2 restart primepos-app"
pm2 delete primepos-app 2>/dev/null || true
pm2 start ecosystem-app.config.cjs
pm2 save

echo ""
echo "=== Deploy complete ==="
