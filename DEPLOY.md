# PrimePOS Deployment Guide

This repository contains GitHub Actions workflows that deploy the `primepos/` application to a VPS and run basic checks on pull requests.

## Required GitHub Secrets

Configure the following secrets in **Settings → Secrets and variables → Actions** for this repository:

| Secret | Description |
|--------|-------------|
| `SSH_PRIVATE_KEY` | The private SSH key used to log in to the VPS as `DEPLOY_USER`. The corresponding public key must be in `~/.ssh/authorized_keys` on the VPS. |
| `DEPLOY_HOST` | The VPS IP address or hostname, e.g. `38.47.35.16`. |
| `DEPLOY_USER` | The SSH user on the VPS, e.g. `admin93`. |

## Workflows

### `deploy-app.yml`

Triggered on every push to `main` that changes files under `primepos/`, and on manual dispatch (`workflow_dispatch`).

Steps performed on the VPS:

1. `git fetch origin main && git reset --hard origin/main` in `/var/www/primepos-app`.
2. `npm ci` in `primepos/` (dev dependencies are required to run `npm run build`).
3. `npm run build`
4. `npx drizzle-kit push --force`
5. `node scripts/run-due-migration.js`
6. Restart the PM2 app named `primepos-app` with `pm2 restart primepos-app`, falling back to delete+start if needed.
7. `pm2 save`
8. Verify the app responds on `http://localhost:5012/api/auth/me`.

The workflow uses SSH key authentication via `webfactory/ssh-agent` and concurrency control so only one deploy runs at a time.

### `pr-check.yml`

Triggered on pull requests to `main` and pushes to `main` that change `primepos/`.

Steps:

1. Check out the repository.
2. Set up Node.js 20.
3. Run `npm ci` in `primepos/`.
4. Run `npm run check` (TypeScript compiler check) with `continue-on-error: true`.

Because the existing codebase currently has TypeScript errors, this check is **informative only** and will not block merges.

## Manual VPS Setup

The following steps only need to be done once on the VPS. They require `sudo` access and cannot be performed by the GitHub Actions runner.

### 1. Clone the repository

```bash
cd /var/www
git clone https://github.com/bestweb-hub/PrimePOS--Final.git primepos-app
```

### 2. Create the application database and user

```bash
sudo bash /var/www/primepos-app/primepos/vps-first-run.sh
```

This creates `primepos_app_db` and `primepos_app_user`. Update `/var/www/primepos-app/primepos/.env` with the resulting `DATABASE_URL`.

### 3. Configure the environment

Create `/var/www/primepos-app/primepos/.env`:

```env
DATABASE_URL=postgresql://primepos_app_user:<password>@localhost:5432/primepos_app_db
PORT=5012
SESSION_SECRET=<a-long-random-secret>
NODE_ENV=production
```

### 4. Build and start the app manually the first time

```bash
cd /var/www/primepos-app/primepos
npm install
npm run build
npx drizzle-kit push --force
node scripts/run-due-migration.js
pm2 start ecosystem.config.cjs
pm2 save
```

### 5. Configure the Cloudflare tunnel

```bash
sudo bash /var/www/primepos-app/primepos/setup-cloudflared.sh
```

This adds an ingress rule for `app.primeclinic24.com → http://localhost:5012` to `/etc/cloudflared/config.yml` and restarts `cloudflared`.

### 6. Add the GitHub Actions deploy key

Add the public key matching `SSH_PRIVATE_KEY` to `/home/admin93/.ssh/authorized_keys` on the VPS.

After these steps, every push to `main` that changes `primepos/` will be deployed automatically.
