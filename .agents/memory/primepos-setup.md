---
name: PrimePOS app setup
description: Key facts about how the PrimePOS app is structured and run in this workspace
---

**Why:** The workspace is a pnpm monorepo but PrimePOS lives as a standalone Express+React project at `/home/runner/workspace/primepos/` with its own `package.json`, its own git repo, and its own drizzle config.

**How to apply:** 
- Run workflow: `cd /home/runner/workspace/primepos && NODE_ENV=development npx tsx server/index.ts` (port 5000)
- Default login: `admin` / `admin123`
- DB schema: `primepos/shared/schema.ts` — push with `cd primepos && npx drizzle-kit push`
- Routes: `primepos/server/routes.ts` — insert before the `/api` 404 catch block at the end
- Storage interface + impl: `primepos/server/storage.ts`
- Sidebar nav: `primepos/client/src/components/app-sidebar.tsx` — mainItems array
- Permissions routing: `primepos/shared/permissions.ts` NAV_TO_MODULE map (must add any new page path here)
- i18n: `primepos/client/src/i18n/` — en.ts, km.ts, zh.ts — add keys to all three
- Git push to `https://github.com/bestweb-hub/PrimePOS--Final.git` must be done by the user or via project_tasks (main agent cannot run git commit/push)
- `artifacts/api-server` artifact.toml path is `/api-server` (NOT `/api`) to avoid route conflict with the main app
