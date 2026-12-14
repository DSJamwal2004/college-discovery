# AdmitIQ — Project Audit (Phase One)

Audit date: 2026-12-14 · Audited commit: `820f5e1` (main, fast-forwarded from origin) · Method: read-only inspection of every source file, schema, seed, config, git history, dependency audit (`npm audit`) and typecheck.

Severity scale: **Critical** (harms users, trust or security now) · **High** (blocks the product vision or is a serious defect) · **Medium** · **Low**.
Each finding is marked **Confirmed** (verified by reading code / running a tool) or **Suspected** (likely, not proven).

---

## 1. What AdmitIQ actually is today

A **college directory** built as an internship-assignment MVP (README says so). Next.js 14 App Router + Prisma + PostgreSQL (Neon) + NextAuth credentials login, deployed on Vercel (`college-discovery-roan.vercel.app` per README).

Implemented user journeys:

| Journey | State |
|---|---|
| Browse/filter colleges (name/city/state text, category, type, state, min rating, max fees, sort) | Works, server-rendered |
| College profile with tabs (overview, courses, placements, reviews) | Works |
| Compare 2–3 colleges side by side | Works (localStorage basket) |
| Register / login (credentials, JWT) | Works |
| Save colleges, save comparisons | Works for logged-in users |
| AI recommendations / assistant | **Does not exist** |
| Eligibility evaluation | **Does not exist** |
| Course discovery independent of colleges | **Does not exist** |
| Entrance exams, scholarships, admissions dates | **Does not exist** |
| Admin / data management / provenance | **Does not exist** |

Product category: a static directory with comparison and bookmarks. It is **not** an AI discovery platform, recommendation engine or admissions tool — despite the name "AdmitIQ".

## 2. Data-integrity findings (most important)

| ID | Sev | Status | Finding |
|---|---|---|---|
| D1 | Critical | Confirmed | **Fabricated ratings & review counts.** `overallRating` (e.g. 4.8), `facultyRating`, `reviewCount` (e.g. 342 for IIT Bombay) are hard-coded in `prisma/seed.ts` with no reviews behind them (only 10 reviews exist in total). They are displayed as real student ratings and used for sorting/filtering ("Min rating"). |
| D2 | Critical | Confirmed | **Fake student reviews.** The seed creates reviews such as "Life-changing experience … B.Tech CSE 2023" authored by the demo account, attaches the *same* text to 5 different colleges, and the UI shows them as student reviews. One says "Best MBA experience in India" and is attached to engineering colleges. |
| D3 | Critical | Confirmed | **Unsourced statistics presented as fact.** Placement stats (avg/median/highest package, placement rate, recruiters), acceptance rates, fees, seat counts, closing ranks and "highlights" (e.g. "Research Papers 3,000+ annually") have no source, no academic year on fees, and no verification status. The home page labels the ranking field "Based on NIRF rankings" though the field mixes engineering and management positions with no year or category. |
| D4 | High | Confirmed | **Ambiguous units.** `College.totalFees` is called "annual fees" in the schema but is compared against `Course.fees` ("total course fees") in the UI; no academic year anywhere, so stale data cannot be detected. |
| D5 | High | Confirmed | `cutoffRank` values have no exam, year, round, category or quota — a closing rank without those dimensions is meaningless and misleading. |
| D6 | Medium | Confirmed | Landing page claims "Join thousands of students" and a "Comparisons made: Daily" stat — not backed by any data. |

See `DATA_QUALITY_AUDIT.md` for the full field-by-field assessment.

## 3. Security findings

| ID | Sev | Status | Finding |
|---|---|---|---|
| S1 | Critical | Confirmed | `next@14.2.18` has critical advisories (incl. CVE-2025-29927 middleware authorization bypass, server-action DoS, image-cache key confusion). `npm audit`: 10 vulnerabilities (4 critical, 4 high). Fix requires upgrading Next (latest 16.5.1). |
| S2 | Critical | Confirmed | `next-auth@4.24.10` / `@auth/core` critical advisories (email normalisation homoglyph bypass, OAuth cookie binding). `@auth/prisma-adapter` is installed but unused. |
| S3 | Critical | Confirmed | `prisma/seed.ts` starts with `prisma.user.deleteMany()` and deletes every table. Both `.env` and `.env.local` point at the **production** Neon database, so `npm run db:seed` on a dev machine wipes all real user accounts, saved colleges and comparisons. |
| S4 | High | Confirmed | No rate limiting on login or registration (credential stuffing / account enumeration). Registration returns 409 "account already exists", confirming which emails are registered. |
| S5 | High | Confirmed | No roles / authorisation model at all, so no safe place to add admin tooling. |
| S6 | Medium | Confirmed | A demo account with a published password (`demo@example.com / demo1234`) exists in production. |
| S7 | Medium | Confirmed | No security headers (CSP, frame-ancestors, referrer-policy). |
| S8 | Low | Confirmed | `next.config.js` uses the deprecated `images.domains`; server-action allowed origins are hard-coded to `localhost:3000`. |
| S9 | Low | Confirmed | `.env`/`.env.local` are correctly git-ignored; no secrets found in git history (`git log -p` on `.env*` shows only `.env.example`). |

## 4. Backend findings

| ID | Sev | Status | Finding |
|---|---|---|---|
| B1 | High | Confirmed | No migrations — schema managed by `prisma db push`, so schema changes to production cannot be reviewed, replayed or rolled back. |
| B2 | High | Confirmed | Search is `ILIKE` on name/shortName/city/state/affiliation only. No course, degree, exam or specialisation search, no typo tolerance, no autocomplete. |
| B3 | Medium | Confirmed | Search/filter logic is duplicated between `src/app/colleges/page.tsx` and `src/app/api/colleges/route.ts`, and the two already disagree (`sortOrder` is ignored by the page). |
| B4 | Medium | Confirmed | `POST /api/compare` does not check the referenced colleges exist (FK violation → 500). Comparison model is fixed to columns A/B/C. |
| B5 | Medium | Confirmed | Unused `searchVector` column; no full-text index. |
| B6 | Medium | Confirmed | No structured logging, no health check, no API documentation, inconsistent error shapes. |
| B7 | Low | Confirmed | `setup.sh` renames folders that no longer exist; obsolete. |

## 5. Frontend findings

| ID | Sev | Status | Finding |
|---|---|---|---|
| F1 | High | Confirmed | No AI, recommendation, eligibility, course or exam pages — the differentiating product does not exist. |
| F2 | Medium | Confirmed | Mobile layout renders the full filter sidebar inline above results (long scroll before any result). |
| F3 | Medium | Confirmed | No `loading.tsx` / `error.tsx` boundaries; fetch failures in client components are swallowed (`.catch(() => {})` patterns) with no user feedback. |
| F4 | Medium | Confirmed | Visual design is a generic navy/amber template; star ratings dominate cards even though they are fabricated (D1). |
| F5 | Low | Suspected | Accessibility gaps: icon-only buttons without labels on cards, tab list without ARIA roles. |
| F6 | Low | Confirmed | Every visible control does perform a real action (no dead buttons found). |

## 6. AI & recommendation audit

There is no LLM integration, no recommendation logic, no preference capture and no eligibility code anywhere in the repository (confirmed by search for provider SDKs, `fetch` to AI endpoints and scoring functions). "Recommended"/"Top" lists are simply `ORDER BY ranking`.

## 7. Testing, ops, documentation

| ID | Sev | Status | Finding |
|---|---|---|---|
| T1 | High | Confirmed | Zero automated tests; no CI. |
| T2 | Medium | Confirmed | No backup procedure for the production database. |
| T3 | Medium | Confirmed | README describes features accurately for the MVP but presents seeded figures as real data. |
| T4 | Low | Confirmed | Working tree had uncommitted `package-lock.json` drift (stashed as `pre-audit lockfile drift`; lockfile is regenerated by the upgrade). |

## 8. What is worth preserving

- Next.js App Router + Prisma + PostgreSQL + NextAuth is a sound, affordable stack for this product.
- College **identities** (names, slugs, cities, states, official websites, establishment years) — useful and largely checkable.
- User accounts, saved colleges, saved comparisons — real user data in production; the schema migration must preserve them.
- Zod validation pattern, URL-driven filter state, compare basket concept.

## 9. Verdict

The codebase is a clean MVP skeleton but the **data layer presents invented numbers as facts**, the core "intelligent discovery" product is absent, and there are critical dependency and operational-safety problems. The plan (`IMPLEMENTATION_PLAN.md`) keeps the stack, upgrades it, rebuilds the data model around provenance, and builds the discovery/recommendation/assistant layers on top.
