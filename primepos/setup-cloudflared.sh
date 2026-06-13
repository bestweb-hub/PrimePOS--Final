#!/bin/bash
# Add the app.primeclinic24.com ingress rule for the new PrimePOS app.
# This script requires sudo because it edits /etc/cloudflared/config.yml
# and restarts the system cloudflared service.
#
# Run as admin93 on the VPS:
#   sudo /var/www/primepos-app/primepos/setup-cloudflared.sh
#
# One-liner alternative:
#   sudo bash /var/www/primepos-app/primepos/setup-cloudflared.sh

set -euo pipefail

CONFIG="/etc/cloudflared/config.yml"
APP_HOST="app.primeclinic24.com"
APP_URL="http://localhost:5012"

if [ ! -f "$CONFIG" ]; then
  echo "ERROR: Cloudflare tunnel config not found at $CONFIG"
  exit 1
fi

# Backup the existing config with a timestamp.
cp "$CONFIG" "$CONFIG.bak.$(date +%Y%m%d%H%M%S)"

# Add the ingress rule near the top if it doesn't already exist.
if grep -qF "$APP_HOST" "$CONFIG"; then
  echo "Ingress rule for $APP_HOST already exists."
else
  echo "Adding ingress rule for $APP_HOST -> $APP_URL ..."
  # Insert after the first 'ingress:' line.
  awk -v host="$APP_HOST" -v service="$APP_URL" '
    /^ingress:/ && !added {
      print
      print "  - hostname: " host
      print "    service: " service
      added = 1
      next
    }
    { print }
  ' "$CONFIG" > "$CONFIG.tmp"
  mv "$CONFIG.tmp" "$CONFIG"
fi

# Ensure a catch-all rule exists at the end so the file remains valid.
if ! grep -qF "service: http_status:404" "$CONFIG"; then
  if ! tail -n 2 "$CONFIG" | grep -qF "http_status:404"; then
    echo "  - service: http_status:404" >> "$CONFIG"
  fi
fi

echo "Restarting cloudflared..."
if systemctl is-active --quiet cloudflared; then
  systemctl restart cloudflared
else
  service cloudflared restart || true
fi

echo "Done. Tunnel should route $APP_HOST -> $APP_URL"
