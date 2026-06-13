#!/bin/bash
# First-run script for the new PrimePOS app database on the VPS.
# Creates a dedicated PostgreSQL role/database (primepos_app_user / primepos_app_db).
# This script requires sudo because it runs psql as the postgres OS user.
#
# Run as admin93 on the VPS:
#   sudo /var/www/primepos-app/primepos/vps-first-run.sh
#
# One-liner alternative:
#   sudo bash /var/www/primepos-app/primepos/vps-first-run.sh

set -euo pipefail

DB_NAME="primepos_app_db"
DB_USER="primepos_app_user"
# Generate a random password if you want; here we default to a documented value
# that must match the DATABASE_URL used by the app.
DB_PASS="${PRIMEPOS_APP_DB_PASS:-Primepos@App1234}"

# Check that we can reach PostgreSQL as the postgres OS user.
if ! sudo -u postgres psql -c "SELECT 1;" >/dev/null 2>&1; then
  echo "ERROR: Cannot connect to PostgreSQL as the postgres OS user."
  echo "Make sure PostgreSQL is installed and running."
  exit 1
fi

echo "Creating database '$DB_NAME' and user '$DB_USER' (if they don't exist)..."

sudo -u postgres psql -v ON_ERROR_STOP=1 <<EOF
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$DB_USER') THEN
    CREATE ROLE $DB_USER WITH LOGIN PASSWORD '$DB_PASS';
  END IF;
END
\$\$;

CREATE DATABASE $DB_NAME WITH OWNER $DB_USER ENCODING 'UTF8' LC_COLLATE 'C.UTF-8' LC_CTYPE 'C.UTF-8' TEMPLATE template0;

GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;

\c $DB_NAME
GRANT ALL ON SCHEMA public TO $DB_USER;
ALTER SCHEMA public OWNER TO $DB_USER;
EOF

echo "Database ready. Update /var/www/primepos-app/primepos/.env with:"
echo "  DATABASE_URL=postgresql://$DB_USER:$(python3 -c "import urllib.parse; print(urllib.parse.quote('$DB_PASS'))")@localhost:5432/$DB_NAME"
