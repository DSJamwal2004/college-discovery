# AdmitIQ

**Indian college discovery built on sourced, verifiable data.** You can search programmes, fees, rankings and eligibility across institutions, compare them side by side, get explainable matches, and ask questions in plain language. Every figure shows where it came from and whether it has been checked.

> **Deployment status:** the live URL (https://college-discovery-roan.vercel.app/) still serves **v1**. v2 lives on branch `admitiq-v2` and is not deployed yet; see [DEPLOYMENT.md](DEPLOYMENT.md).

## What it does

- **Discover:**
  - Fuzzy search, typo-tolerant ("iit bombai" finds IIT Bombay).
  - Filters for course, degree level, stream, state, city, annual budget, entrance exam, institution type and NIRF-ranked.
  - Live facet counts and a mobile filter drawer.
- **College profiles:**
  - Programmes with fees per year, marked ≈ when estimated, plus the academic year and verification status.
  - An eligibility checker, rankings scoped to their NIRF category, accreditation, placements, sources, and "report incorrect information".
- **Courses and exams:** browse by specialisation or entrance exam, independent of any single college.
- **Compare:** 2–4 institutions side by side, with unknowns shown as unknown.
- **Match me:**
  - A weighted score you can tune: course, budget, location, eligibility, type and NIRF.
  - Each result comes with reasons, trade-offs, unknowns and a "coverage" figure, so you can see how much of the score rests on known data.
- **Ask:**
  - An assistant that answers only from the database.
  - It keeps context for follow-ups ("cheaper ones", "compare the first two") and offers relaxations when nothing matches.
- **Accounts (optional):** shortlist with application status and notes, saved comparisons, history, academic profile, data export and account deletion.
- **Admin data desk:**
  - Coverage dashboard, institution and programme editing, sources, report triage, a validated CSV importer with dry runs, and an audit log.
  - A value can be marked **Verified** only with an official source.

### What it deliberately does not do

- It does not predict admission chances.
- It shows no star ratings or reviews.
- It never mixes ranking categories.
- It never fills missing data with guesses.

See [the methodology page](src/app/methodology/page.tsx) and [DATA_QUALITY_AUDIT.md](DATA_QUALITY_AUDIT.md).

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS · Prisma 5 + PostgreSQL (`pg_trgm`) · next-auth (credentials, JWT) · zod 4 · Vitest · optional Anthropic API (`claude-opus-5-5`).

## Getting started

Requirements: Node 20+ and PostgreSQL 14+.

```powershell
npm install
Copy-Item .env.example .env
```

Edit `.env`: set `DATABASE_URL` and `DIRECT_URL` to a local database, and set `NEXTAUTH_SECRET` (`openssl rand -base64 32`). Then:

```powershell
npx prisma migrate deploy
```

```powershell
npm run db:seed
```

```powershell
npm run dev
```

On a **local** database, the seed creates the demo student `demo@example.com` with password `demo1234`. To create an admin, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (at least 12 characters) and re-run the seed. The seed refuses to write to a non-local database unless `ALLOW_REMOTE_SEED=1`.

The assistant works without any API key. To let Claude handle criteria extraction and phrasing (billed to your Anthropic account), set `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY`.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev`, `npm run build`, `npm start` | Next.js |
| `npm test` | All tests. Integration tests need a local `*_test` database (`TEST_DATABASE_URL`, default `postgresql://admitiq@localhost:5433/admitiq_test`), migrated and seeded. |
| `npm run test:unit`, `npm run test:integration` | Each suite on its own |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run db:migrate` | `prisma migrate deploy` |
| `npm run db:seed` | Idempotent reference-data sync |
| `npm run db:backup` | JSON export of every table to `backups/` |

## API

All responses use `{ data, meta? }` or `{ error: { code, message, details? } }`.

| Method | Path | Auth |
|---|---|---|
| GET | `/api/health` | — |
| GET | `/api/colleges?q&stream&level&spec&state&city&type&exam&maxAnnualFee&maxTotalFee&ranked&sort&page&limit` | — |
| GET | `/api/colleges/:slug`, `/api/suggest?q`, `/api/compare?ids=a,b` | — |
| GET | `/api/courses`, `/api/courses/:key`, `/api/exams`, `/api/exams/:slug` | — |
| POST | `/api/recommendations` | — |
| POST | `/api/assistant/chat`; GET/DELETE `/api/assistant/conversations/:id` | owner (user or anonymous cookie) |
| POST | `/api/reports`, `/api/auth/register` | — (rate-limited) |
| GET/POST | `/api/me/shortlist`; PATCH/DELETE `/api/me/shortlist/:collegeId` | user |
| GET/POST | `/api/me/comparisons`; DELETE `/api/me/comparisons/:id` | user |
| GET/PUT | `/api/me/profile`; GET/DELETE `/api/me/history`; GET `/api/me/export`; GET/DELETE `/api/me` | user |
| * | `/api/admin/{dashboard,colleges,colleges/:id,colleges/:id/programs,programs/:id,sources,reports,reports/:id,import,audit}` | admin |

## Documentation

| Document | Contents |
|---|---|
| [PROJECT_AUDIT.md](PROJECT_AUDIT.md) | Audit of v1: security, data fabrication, defects |
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | Phased plan and non-goals |
| [ARCHITECTURE_OVERVIEW.md](ARCHITECTURE_OVERVIEW.md) | Layers, data model, flows, security boundaries |
| [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md) | ADRs |
| [DATA_QUALITY_AUDIT.md](DATA_QUALITY_AUDIT.md) | Field-by-field data assessment and verification counts |
| [RISK_REGISTER.md](RISK_REGISTER.md) | Risks and mitigations |
| [TEST_REPORT.md](TEST_REPORT.md) | Test results, defects found, gaps |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Environment, production migration runbook, rollback |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | Current status and owner actions |

## Data sources and licensing

Reference data comes from official sources only: NIRF (Ministry of Education), exam bodies (jeeadv.ac.in, iimcat.ac.in) and institutions' own websites. Each source URL and retrieval date is recorded in `data_sources`. No aggregator sites are scraped. Legacy v1 values are kept but labelled **Unverified** until they are checked.

## License

MIT
