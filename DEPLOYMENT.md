# Deployment

> **Status (2026-12-14): v2 is NOT deployed.** The live Vercel URL still serves v1 from `main`. Everything below is prepared and rehearsed locally. Three steps need the owner, because they touch production or cost money: back up and migrate the Neon database, deploy, and (optionally) enable the paid AI provider.

## 1. Target platform

| Concern | Choice | Why |
|---|---|---|
| Hosting | Vercel (existing project) | Already connected to the repo; first-class Next.js 16 support; free tier is enough for this traffic. |
| Database | Neon PostgreSQL (existing) | Already holds the v1 data and users. `pg_trgm` is available on Neon. |
| AI (optional) | Anthropic API, `claude-opus-5-5` | Off by default. The app is fully functional without it (deterministic parser and answers). |
| Rate limiting | Postgres table `rate_limits` | No extra service (no Redis bill). Fails open if the table is unreachable. |

## 2. Environment variables (Vercel → Project → Settings → Environment Variables)

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Neon **pooled** URL (`-pooler` host), `?sslmode=require`. |
| `DIRECT_URL` | yes | Neon **direct** URL. Used only by `prisma migrate`. |
| `NEXTAUTH_SECRET` | yes | New random value: `openssl rand -base64 32`. Do not reuse the development value. |
| `NEXTAUTH_URL` | yes | The production origin, e.g. `https://college-discovery-roan.vercel.app`. |
| `AI_PROVIDER` | no | Empty = deterministic. `anthropic` enables the model (**billed**). |
| `ANTHROPIC_API_KEY` | only with `AI_PROVIDER=anthropic` | From console.anthropic.com. Set a monthly spend limit there first. |
| `AI_MODEL` | no | Default `claude-opus-5-5`. |

Never set `ALLOW_REMOTE_SEED`, `SEED_ADMIN_*` or `BACKUP_DATABASE_URL` in Vercel. They are for one-off commands run from a trusted machine.

## 3. Production database migration (owner-run, one time)

The v2 migration **removes fabricated v1 data**: ratings, reviews, acceptance rates, cutoff ranks, highlights and the `reviews` / `college_highlights` tables. It also restructures comparisons. User accounts, saved colleges and saved comparisons are preserved; this was rehearsed on a copy of legacy-shaped data. Take a backup first.

```powershell
# 0. From the repo, with the production URLs only in this shell session
$env:PROD = "<Neon direct URL>"

# 1. Backup: a native dump plus a JSON export of every table
pg_dump $env:PROD --no-owner --no-privileges -Fc -f backups/prod-before-v2.dump
$env:BACKUP_DATABASE_URL = $env:PROD; npm run db:backup

# 2. Mark the legacy schema as the baseline (production was created with `db push`, so it has no migration history)
$env:DATABASE_URL = $env:PROD; $env:DIRECT_URL = $env:PROD
npx prisma migrate resolve --applied 0_init

# 3. Apply v2 (transactional; creates pg_trgm, provenance tables, moves data)
npx prisma migrate deploy

# 4. Load verified reference data (exams, NIRF 2025 ranks, eligibility rules). Idempotent; never deletes users.
$env:ALLOW_REMOTE_SEED = "1"; npm run db:seed

# 5. Optional: create the first admin (password ≥ 12 chars). Do this from your own terminal.
$env:SEED_ADMIN_EMAIL = "you@example.com"; $env:SEED_ADMIN_PASSWORD = "<strong password>"; npm run db:seed

# 6. Clear the variables
Remove-Item Env:PROD, Env:DATABASE_URL, Env:DIRECT_URL, Env:ALLOW_REMOTE_SEED, Env:SEED_ADMIN_EMAIL, Env:SEED_ADMIN_PASSWORD, Env:BACKUP_DATABASE_URL -ErrorAction SilentlyContinue
```

The seed creates the `demo@example.com` account **only on a local database**, so it is never created in production. If v1 created a demo account in production, delete it from the admin desk or with SQL.

**Rollback:** `pg_restore --clean --no-owner -d $env:PROD backups/prod-before-v2.dump`, then redeploy the previous Vercel deployment.

## 4. Deploy

1. Run the migration (section 3) **before** the new code goes live, because v2 code does not run against the v1 schema.
2. Merge `admitiq-v2` into `main` (or promote a preview deployment of the branch). Vercel runs `npm install` (whose `postinstall` runs `prisma generate`) and `next build`.
3. Smoke test:
   - `GET /api/health` → `{"status":"ok","database":"ok"}`.
   - Search, a college page, compare, the assistant, sign-in, and `/admin` (404 unless admin).

Migrations are deliberately **not** run in the Vercel build: a schema change in production should be a deliberate, backed-up step.

## 5. Security checklist (done in code)

- Security headers: CSP, `frame-ancestors 'none'`, HSTS in production, `nosniff`, Referrer-Policy and Permissions-Policy (`next.config.js`). `X-Powered-By` is off.
- Every admin route and page re-reads the role from the database. Non-admins get 404 on pages and 403 on APIs.
- Rate limits: login (10 per 15 min per email), registration (5 per hour per IP), assistant, search, reports, export.
- Passwords hashed with bcrypt (cost 12). Login takes constant time for unknown emails.
- The anonymous assistant cookie is httpOnly, and only its SHA-256 hash is stored.
- No secrets in the repo or its history (verified). `.env*` files are git-ignored. `.env.example` lists the names only.

## 6. CI

`.github/workflows/ci.yml` runs on GitHub Actions: audit, typecheck, lint, migrate and seed a throwaway Postgres, all tests, and build. It needs no secrets.
