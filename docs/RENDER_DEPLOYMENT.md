# Divine Bharat Release 1 — Render Free Plan Deployment Runbook (Option A)

This document defines the approved **Option A** Render Free Plan deployment configuration, environment variables, security controls, operational limitations, and safe first-deployment procedure for **Divine Bharat Release 1** within the team member's Render workspace.

- **Existing Public Website (Preserved As-Is):** `divine-bharath` (existing Free Node Web Service in Oregon, URL `https://divine-bharath.onrender.com`), adapted to build `dist-public/` and serve it securely via the hardened root `server.js` — preserving its exact URL with zero downtime.
- **New Release 1 Infrastructure (Blueprint-Managed in Singapore):** `divine-bharat-postgres` (Free PostgreSQL 16), `divine-bharat-api` (Free Node Web Service), and `divine-bharat-admin` (Free Static Site).

> **Workspace isolation notice:** Keep all Divine Bharat resources isolated to Divine Bharat. Do **not** modify, unlink, or reuse resources belonging to any other project in the same Render workspace (such as Escapde Travels).

---

## 1. Target Render Architecture (Option A)

| # | Render Resource Name | Managed By | Service Type | Plan / Region | Publish / Entry | Purpose |
|---|---|---|---|---|---|---|
| 1 | `divine-bharath` | Existing Render Dashboard service *(preserved)* | Free Web Service (Node) | `free` / `oregon` | `npm run start:public` (`dist-public/`) | Existing public website at `https://divine-bharath.onrender.com`, served strictly from allowlisted `dist-public/`. |
| 2 | `divine-bharat-api` | [`render.yaml`](../render.yaml) *(new)* | Free Web Service (Node) | `free` / `singapore` | `npm run prisma:migrate:deploy && npm run start:backend` | Express + TypeScript + Prisma REST API (`/api/v1/*`) with health check `/api/v1/health`. |
| 3 | `divine-bharat-admin` | [`render.yaml`](../render.yaml) *(new)* | Free Static Site | Free / Global CDN | `admin/dist` | React + Vite Admin Portal with SPA rewrite (`/* -> /index.html`), no source maps, and `noindex` headers. |
| 4 | `divine-bharat-postgres` | [`render.yaml`](../render.yaml) *(new)* | Free PostgreSQL *(30-day trial)* | `free` / `singapore` (PostgreSQL 16) | Internal private URL (for API); External TLS URL (for authorized local bootstrap) | Dedicated database (`divine_bharat_prod`). Never shared with local dev/test or other workspace projects. |

> **Zero duplicate services:** The duplicate public Static Site declaration has been removed from [`render.yaml`](../render.yaml). Syncing [`render.yaml`](../render.yaml) creates **only** the three new Singapore resources (`divine-bharat-postgres`, `divine-bharat-api`, `divine-bharat-admin`) and never duplicates or modifies the existing `divine-bharath` Node Web Service.

---

## 2. Exact Build, Migration & Start Commands

### Public Website (`divine-bharath`) — Existing Free Node Web Service (Preserved URL)
Update these settings directly on the existing `divine-bharath` service in Render Dashboard **before** merging `feature/phase1-landing-page` into `main`:
- **Build Command:** `npm run build:public` *(replaces `yarn install`; uses Node built-ins only — zero package installs required, avoids Yarn workspace errors, copies only the 11 allowlisted public files into `dist-public/`, and injects `<meta name="divine-bharat-api-base">` when `PUBLIC_API_BASE_URL` is set)*
- **Start Command:** `npm run start:public` *(replaces `yarn start`; executes `node server.js --dist` in strict production mode)*
- **Health Check Path:** `/healthz` *(returns HTTP `200` with `{"status":"ok","service":"divine-bharat-public","mode":"production"}`)*
- **Production Serving Safeguards in `server.js`:**
  - Serves files **exclusively** from `dist-public/` and fails fast at startup if `dist-public/index.html` is missing (never falls back to repository root).
  - Enforces explicit allowlist (`index.html`, `store.html`, `trips.html`, `app.js`, `style.css`, and `assets/*`), canonical `realpath` containment, dotfile/traversal blocking, malformed-URL/null-byte rejection (`400`), `GET`/`HEAD`-only enforcement (`405`), security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`), and no wildcard CORS.
  - `backend/`, `admin/`, `prisma/`, `scripts/`, `docs/`, `server.js`, `package*.json`, `render.yaml`, and `.env*` can **never** be served publicly.

### Backend API (`divine-bharat-api`) — Free Web Service (`singapore`)
- **Build Command:** `npm ci --include=dev && npm run prisma:generate && npm run build:backend`
  - `--include=dev` is required because Render sets `NODE_ENV=production`; without it, `npm ci` skips `typescript` and `prisma` CLI from `devDependencies`.
- **Start Command (with Safe Startup Migrations):** `npm run prisma:migrate:deploy && npm run start:backend`
  - **Why not `preDeployCommand`?** Render restricts `preDeployCommand` to **paid** Web Services; including it on `plan: free` causes Blueprint/deploy rejection.
  - **Why this is safe on Free Web Service:**
    1. `startCommand` runs inside Render's Singapore private network where the internal `DATABASE_URL` (`fromDatabase.connectionString`) is reachable.
    2. `prisma migrate deploy` is strictly idempotent (tracks applied files in `_prisma_migrations`), never runs `prisma:seed`, and never resets or truncates data.
    3. Because `&&` chains startup, any failed migration aborts immediately before Express binds `PORT` or responds to `/api/v1/health`.
    4. Render Free Web Services run as a single instance, avoiding multi-instance migration startup races.
  - **Upgrade note:** When upgrading `divine-bharat-api` to `plan: starter` or higher, move `npm run prisma:migrate:deploy` into `preDeployCommand` and set `startCommand: npm run start:backend`.
- **Health Check Path:** `/api/v1/health` (returns HTTP `200` with `database.status = "connected"`, or HTTP `503` in production if the database is unreachable).

### Admin Portal (`divine-bharat-admin`) — Free Static Site
- **Build Command:** `npm ci --include=dev && npm run build:admin`
  - `admin/vite.config.ts` disables production source maps (`sourcemap: false`) and fails the Render build immediately if `VITE_API_BASE_URL` is missing, non-HTTPS, points to `localhost`/`127.0.0.1`, or does not end with `/api/v1`.
- **Publish Directory:** `admin/dist`
- **SPA Rewrite Rule:** `/*` → `/index.html` (`type: rewrite`) so deep links (`/login`, `/enquiries/:id`, `/daily-panjangam`, `/settings`) resolve without 404s.

---

## 3. Environment Variables Reference (No Secret Values)

### Public Website (`divine-bharath` — Existing Node Web Service)

| Variable | Required in Prod | Value Guidance |
|---|---|---|
| `NODE_ENV` | **Yes** | `production` — enforces strict `dist-public/` serving mode and production cache headers in `server.js`. |
| `PUBLIC_API_BASE_URL` | **Yes (Build-time)** | Exact HTTPS URL of `divine-bharat-api` ending in `/api/v1` (e.g. `https://divine-bharat-api.onrender.com/api/v1` or `https://api.divinebharat.in/api/v1`). Public value only — never put secrets here. |
| `PORT` | Managed by Render | Automatically injected by Render (`10000` default); `server.js` reads `process.env.PORT`. |

### Backend API (`divine-bharat-api`)

| Variable | Required in Prod | Value Guidance |
|---|---|---|
| `NODE_ENV` | Yes | `production` — enables strict env validation, `__Secure-` cookie prefix, `Secure` flag, `503` DB health behavior, and production error redaction. |
| `PORT` | Managed by Render | Automatically injected by Render (`10000` default); `backend/src/config/env.ts` reads `process.env.PORT`. |
| `LOG_LEVEL` | Recommended | `info` for structured Pino JSON logs without debug noise. |
| `DATABASE_URL` | **Yes (Secret)** | Linked via `fromDatabase: divine-bharat-postgres` (`property: connectionString`) — uses Render's **Internal Database URL** over the Singapore private network. Never hardcoded. |
| `ADMIN_JWT_ACCESS_SECRET` | **Yes (Secret)** | Cryptographically random secret (`>= 32` chars; `generateValue: true` in `render.yaml`). Startup fails fast if missing or `< 32` chars. |
| `CORS_ORIGINS` | **Yes** | Comma-separated exact HTTPS origins of the Public Website and Admin Portal, with **no trailing slashes** (e.g. `https://divine-bharath.onrender.com,https://divine-bharat-admin.onrender.com`). Wildcard `*` causes startup to fail fast. |
| `TRUST_PROXY` | **Yes** | `1` behind Render's reverse proxy so `req.ip`, rate limiting, and `ActivityLog` IP logging record real client IPs. |
| `REQUEST_BODY_LIMIT` | Optional | `256kb` payload limit for Express JSON/URL-encoded bodies. |
| `ADMIN_ACCESS_TOKEN_TTL_SECONDS` | Optional | `900` (15 minutes). Short-lived access tokens remain in browser memory only (never `localStorage`). |
| `ADMIN_SESSION_TTL_DAYS` | Optional | `7` days for rotating server-side `AdminSession` refresh tokens stored as SHA-256 hashes in PostgreSQL. |
| `ADMIN_COOKIE_SAME_SITE` | **Yes** | `none` when Admin Portal and Backend API use separate `*.onrender.com` origins; switch to `lax` when both share same-site custom subdomains (e.g. `admin.divinebharat.in` + `api.divinebharat.in`). |

### Admin Portal (`divine-bharat-admin`)

| Variable | Required in Prod | Value Guidance |
|---|---|---|
| `VITE_API_BASE_URL` | **Yes (Build-time)** | Exact HTTPS URL of `divine-bharat-api` ending in `/api/v1` (e.g. `https://divine-bharat-api.onrender.com/api/v1` or `https://api.divinebharat.in/api/v1`). Embedded into the static JS bundle at build time — never place secrets here. |

---

## 4. Render Free Plan Limitations & Operational Risks

| Area | Render Free Plan Behavior | Impact on Divine Bharat & Mitigation |
|---|---|---|
| **PostgreSQL 30-day expiry** | Free PostgreSQL expires **30 days** after creation, with a **14-day grace period** to upgrade before permanent deletion. | **Critical:** Set a calendar reminder at Day 20 to upgrade `divine-bharat-postgres` to a paid plan (`basic-256mb`+) or export a `pg_dump` backup before Day 30. |
| **No automated DB backups** | Free PostgreSQL has no automated Render backups or PITR (1 GB storage, 256 MB RAM). | Take periodic encrypted manual backups using `pg_dump` over TLS from an authorized machine until upgraded. |
| **Shared 750 free hours / month (Option A note)** | Free Web Services share **750 free instance hours/month per Render workspace**. | Under Option A, both `divine-bharath` (public) and `divine-bharat-api` (API) draw from the same 750-hour pool alongside any other Free Web Service in the workspace (such as Escapde Travels). Monitor workspace hours in Render Billing, and plan migration of the public site to a Free Static Site (0 compute hours) when attaching a custom domain (`divinebharat.in`). |
| **15-minute idle spin-down** | Free Web Services spin down after **15 minutes** idle; the next request incurs a **~50–60 second cold start**. | Both `divine-bharath` (Oregon) and `divine-bharat-api` (Singapore) can experience cold starts after idle windows. Moving the public site to a Free Static Site eliminates public HTML cold starts completely. |
| **No Render Shell & No One-Off Jobs** | Free Web Services do **not** provide interactive Render Shell (SSH) or One-Off Jobs. | Run initial seed and Super Admin bootstrap securely from an **authorized local machine** via Render PostgreSQL External URL with TLS (`?sslmode=require`) — see Section 6. |

---

## 5. Security, Cookies & Panchangam Governance

### Authentication Cookies Across Separate Domains vs Same-Site Subdomains
Refresh tokens are 512-bit opaque random values hashed with SHA-256 in PostgreSQL (`admin_sessions`) with strict token rotation and replay family revocation. In production, cookies use host-only name `__Secure-db_admin_refresh` (`Domain` omitted), `HttpOnly: true`, `Secure: true`, `Path: /api/v1/admin/auth`, and CSRF protection requires both an allowlisted `Origin` header and `X-Requested-With: DivineBharatAdmin`.

| Deployment Topology | Example Origins | `ADMIN_COOKIE_SAME_SITE` | Browser Refresh-Cookie Compatibility | Recommendation |
|---|---|---|---|---|
| **Separate `*.onrender.com` hosts** *(cross-site — `.onrender.com` is on the Public Suffix List)* | `https://divine-bharat-admin.onrender.com` → `https://divine-bharat-api.onrender.com` | `none` *(requires `Secure` + HTTPS)* | **Degraded on strict privacy browsers:** Safari ITP (macOS/iOS), Brave Shields (default), and Firefox Strict ETP block third-party (`SameSite=None`) cookies across PSL-separated hosts. Login succeeds (15-min in-memory JWT works), but page refresh triggers `POST /api/v1/admin/auth/refresh` without the cookie (`401`) and requires re-login. Works reliably in standard Chrome/Edge. | Acceptable for initial Free-tier launch before custom DNS cutover. |
| **Same-site custom subdomains** *(first-party / same-site over HTTPS)* | `https://divinebharat.in`, `https://admin.divinebharat.in` → `https://api.divinebharat.in` | **`lax`** *(recommended)* | **Full compatibility across all browsers** (Safari, iOS Safari, Brave, Firefox, Chrome, Edge). Same-site cookies are first-party and immune to third-party cookie blocking. Exact `CORS_ORIGINS` and `X-Requested-With` CSRF protection remain enforced. | **Strongly recommended for permanent production.** |

### Daily Panchangam Draft-Only Governance
- `npm run job:sync-panjangam` / `:prod` and `POST /api/v1/admin/panjangam/recalculate` are strictly **draft-only** (`published: 0`) and **never** auto-create or auto-update `DailyPanjangamPublication`.
- Public `GET /api/v1/public/panjangam` returns honest `status: "UNAVAILABLE"` until an authorized administrator holding `daily_panjangam:publish` reviews **Daily Panchangam → Pending Drafts** and explicitly publishes approved dates with a mandatory audit reason.

---

## 6. Safe Migration, Seeding & Super Admin Bootstrap (Without Render Shell)

Run from an **authorized local machine** over **PostgreSQL External Database URL with TLS (`?sslmode=require`)**. Never commit production URLs, paste them into `.env`, or place them inline in shell history.

1. **Read the Render External Database URL silently in memory (TLS verified):**
   ```zsh
   printf "Paste Render External DATABASE_URL (with ?sslmode=require): "
   read -rs PROD_DB_URL
   echo ""

   case "$PROD_DB_URL" in
     postgresql://*singapore-postgres.render.com/*sslmode=require*)
       echo "Verified: Singapore Render PostgreSQL URL with TLS (sslmode=require)."
       ;;
     *)
       echo "ABORT: URL must target singapore-postgres.render.com and include sslmode=require."
       unset PROD_DB_URL
       ;;
   esac
   ```

2. **Optional migration pre-check** *(also runs automatically on `divine-bharat-api` startup)*:
   ```zsh
   DATABASE_URL="$PROD_DB_URL" npm run prisma:migrate:deploy
   ```

3. **Run the non-destructive reference-data seed** *(safe to rerun — `update: {}` preserves admin edits)*:
   ```zsh
   DATABASE_URL="$PROD_DB_URL" npm run prisma:seed
   ```

4. **Bootstrap the production Super Admin interactively (masked password, Argon2id):**
   ```zsh
   DATABASE_URL="$PROD_DB_URL" npm run bootstrap:super-admin
   ```

5. **(Optional) Stage initial `T-1` to `T+14` draft Daily Panchangam calculations (draft-only):**
   ```zsh
   DATABASE_URL="$PROD_DB_URL" npm run job:sync-panjangam
   ```
   *(Or trigger **Sync 14 days** directly inside the Admin Portal after login.)*

6. **Clear the secret from memory immediately:**
   ```zsh
   unset PROD_DB_URL
   ```
   *(Recommended: Restrict external IP access in Render Dashboard → `divine-bharat-postgres` → **Access Control** after bootstrap completes.)*

---

## 7. Exact Deployment Sequence (Option A — Zero URL Change)

Execute in this exact order on the team member's Render account (do **not** touch Escapde Travels):

1. **Temporarily Disable Auto-Deploy on Existing `divine-bharath`:**
   In Render Dashboard → `divine-bharath` → **Settings**, set **Auto-Deploy** to **Off**.
   > **Why you must NOT change Build/Start commands before merging to `main`:** The current `main` branch does not yet contain `scripts/build-public.js`, `"build:public"`, `"start:public"`, or `/healthz`. Saving new Build/Start commands on Render before the updated code reaches `main` immediately triggers a deploy against the old `main` commit and fails with `Missing script: "build:public"`. Conversely, leaving Auto-Deploy **On** while merging would cause the old `yarn install` command to fail against npm workspaces. Pausing Auto-Deploy first prevents both failure modes cleanly.
2. **Merge Approved Branch into `main`:**
   Review local changes, commit cleanly, and merge `feature/phase1-landing-page` into `main` (while `divine-bharath` Auto-Deploy is Off so the live site stays undisturbed during the brief transition).
3. **Update Existing `divine-bharath` Service Settings:**
   Now that the updated scripts and hardened `server.js` are present on `main`, update **only** `divine-bharath` in Render Dashboard → **Settings / Environment**:
   - Change **Build Command** from `yarn install` to `npm run build:public`
   - Change **Start Command** from `yarn start` to `npm run start:public`
   - Set **Health Check Path** to `/healthz`
   - Add `NODE_ENV=production`
   *(Do not add `PUBLIC_API_BASE_URL` until Step 7 confirms the live API URL; `build-public.js` succeeds cleanly without it.)*
4. **Re-Enable Auto-Deploy & Trigger Manual Deployment:**
   Set **Auto-Deploy** back to **On** on `divine-bharath`, then click **Manual Deploy → Deploy latest commit**. Confirm `divine-bharath` deploys cleanly at `https://divine-bharath.onrender.com`, `GET https://divine-bharath.onrender.com/healthz` returns `200`, and `/package.json`, `/server.js`, `/backend/prisma/schema.prisma`, and `/render.yaml` all return `404`.
5. **Provision the 3 New Singapore Resources via [`render.yaml`](../render.yaml) (or Dashboard):**
   - `divine-bharat-postgres` (`plan: free`, PostgreSQL `16`, `singapore`)
   - `divine-bharat-api` (`plan: free`, `singapore`, linked to `divine-bharat-postgres` Internal Database URL)
   - `divine-bharat-admin` (Free Static Site, `admin/dist`, SPA rewrite)
6. **Verify Backend API Health:** Confirm `GET https://<your-api-domain>/api/v1/health` returns `200` with `"database": { "status": "connected" }`.
7. **Initialize Production DB & Bootstrap Super Admin (Section 6):** Run `prisma:seed`, `bootstrap:super-admin`, and optional draft `job:sync-panjangam` over TLS, then `unset PROD_DB_URL`.
8. **Connect URLs Across All Three Services:**
   - On `divine-bharat-admin`: set `VITE_API_BASE_URL=https://<your-api-domain>/api/v1` and redeploy.
   - On `divine-bharat-api`: set `CORS_ORIGINS=https://divine-bharath.onrender.com,https://<your-admin-domain>` and redeploy/restart.
   - On existing `divine-bharath`: set `PUBLIC_API_BASE_URL=https://<your-api-domain>/api/v1` and trigger a clean redeploy so `dist-public/index.html` receives `<meta name="divine-bharat-api-base">`.
9. **Post-Deploy Verification Checklist:**
   - Verify `https://divine-bharath.onrender.com` loads all 11 official services from the Singapore API, submits a test enquiry cleanly to `POST /api/v1/public/enquiries`, and still returns `404` for `/backend/...`, `/admin/...`, `/server.js`, `/package.json`, `/render.yaml`, and `/.env`.
   - Sign in to `https://<your-admin-domain>/login`, confirm the test enquiry appears, open **Daily Panchangam → Pending Drafts** to explicitly publish approved dates (`daily_panjangam:publish`), and verify published dates appear on `https://divine-bharath.onrender.com`.
   - Set a Day-20 reminder to upgrade `divine-bharat-postgres` before the 30-day Free PostgreSQL trial expires.

### Future Migration Note (Option B — Custom Domain)
When moving to a custom domain (`divinebharat.in`, `admin.divinebharat.in`, `api.divinebharat.in`), create a Free Static Site publishing `dist-public` for `divinebharat.in`, switch `ADMIN_COOKIE_SAME_SITE=lax`, update `CORS_ORIGINS`, verify zero-downtime traffic, and then retire the legacy Oregon `divine-bharath` Node Web Service to reclaim Free Web Service hours and eliminate public cold starts.
