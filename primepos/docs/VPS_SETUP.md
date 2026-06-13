# VPS Deployment Setup for app.primeclinic24.com

## What was already done

- Cloned repo to `/var/www/primepos-app`
- Installed dependencies with `npm install`
- Built the app with `npm run build`
- Pushed the Drizzle schema and ran due-management migration
- Created `/var/www/primepos-app/primepos/.env` with `PORT=5012`
- Started PM2 app `primepos-app` on port `5012`
- Verified `curl http://localhost:5012/` returns `200`

## Remaining manual step: add Cloudflare Tunnel hostname

The app is running on the VPS but is not exposed publicly yet. Add an ingress rule for `app.primeclinic24.com` in the Cloudflare Tunnel config.

Run on the VPS as a user with sudo:

```bash
sudo nano /etc/cloudflared/config.yml
```

Add this entry **before** the final `service: http_status:404` catch-all:

```yaml
  - hostname: app.primeclinic24.com
    service: http://localhost:5012
```

Then restart the tunnel:

```bash
sudo systemctl restart cloudflared
```

Verify:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://app.primeclinic24.com/
```

## Optional: separate database

The current deployment reuses the existing `primepos_db` database. To use a dedicated database for `app.primeclinic24.com`, create one and update `.env`:

```bash
# Run as postgres superuser
sudo -u postgres psql -c "CREATE USER primepos_app_user WITH PASSWORD 'StrongPasswordHere' CREATEDB;"
sudo -u postgres psql -c "CREATE DATABASE primepos_app_db OWNER primepos_app_user;"
```

Then update `/var/www/primepos-app/primepos/.env`:

```env
DATABASE_URL=postgresql://primepos_app_user:StrongPasswordHere@localhost:5432/primepos_app_db
```

and restart:

```bash
cd /var/www/primepos-app/primepos
npx drizzle-kit push --force
node scripts/run-due-migration.js
pm2 restart primepos-app
```

## CI/CD with GitHub Actions

The workflow `.github/workflows/deploy-app.yml` deploys automatically on every push to `main`.

### Required GitHub secrets

Go to **Repository Settings > Secrets and variables > Actions** and add:

| Secret | Value |
|--------|-------|
| `DEPLOY_HOST` | `38.47.35.16` (or the host you use for SSH) |
| `DEPLOY_USER` | `admin93` |
| `SSH_PRIVATE_KEY` | The private key that can SSH into the VPS as `admin93` |

### What the pipeline does

1. SSHs to the VPS
2. Runs `/var/www/primepos-app/primepos/deploy-app.sh`:
   - `git pull`
   - `npm install`
   - `npm run build`
   - `npx drizzle-kit push --force`
   - `node scripts/run-due-migration.js`
   - `pm2 restart primepos-app`

### Manual deploy (if needed)

```bash
ssh admin93@38.47.35.16 'bash /var/www/primepos-app/primepos/deploy-app.sh'
```
