# AdmitIQ — Project status

_As of 2026-12-14: v2 merged to `main`, deployed on Vercel, production database migrated._

## Summary

AdmitIQ v2 is implemented and tested locally. Its data model is built on provenance, and it covers:

- Discovery and search.
- College, course and exam pages.
- A comparison workspace.
- Explainable matching with eligibility checks.
- A grounded assistant.
- Student accounts: shortlist, comparisons, history, profile, export and deletion.
- An admin data desk: edits, verification, reports, CSV import and an audit log.
- Security hardening, CI and documentation.

v2 is live at https://college-discovery-roan.vercel.app/ (production database migrated and seeded on 2026-12-14; `/api/health` reports ok).

## Feature status

| Area | Status | Notes |
|---|---|---|
| Search and filters | ✅ Works, tested | Name (fuzzy), course, level, stream, state, city, fees, exam, type and NIRF-ranked filters; facets; pagination; sorting. |
| College profiles | ✅ Works, tested | Programmes and fees with status; eligibility checker; rankings; accreditation; placements; campus; sources; error reports. |
| Courses and exams | ✅ Works, tested | Browsable without a college. |
| Comparison | ✅ Works, tested | 2–4 institutions, a stream filter and scale bars; saving requires an account. |
| Matches (recommender) | ✅ Works, tested | Weighted, with coverage and explanations; no admission probability, by design. |
| Assistant | ✅ Works deterministically, tested | The LLM path is implemented and mock-tested, but **not run against the real API** (needs a key and spend approval). |
| Student dashboard | ✅ Works, tested | Shortlist statuses and notes, comparisons, history, profile, export, deletion. |
| Admin desk | ✅ Works, tested | Coverage dashboard, editing, verification rules, reports, CSV import, sources, audit log. |
| Security | ✅ | Headers, rate limits, role re-check, owner scoping, bcrypt; 0 audit findings. |
| CI | ✅ Written | `.github/workflows/ci.yml`; it has not run on GitHub yet (nothing pushed). |
| Data verification | ⚠️ Partial | NIRF ranks are verified (19). 12 of 52 eligibility rules and 2 of 13 exams are verified. **No fees are verified yet.** See DATA_QUALITY_AUDIT.md §6. |
| Deployment | ✅ Live | Merged to `main`; Neon migrated with `0_init` baseline + `20261214000000_v2_provenance`, reference data seeded. Pre-migration backup: `backups/prod-2026-12-14.dump`. |

## Actions that need the owner

1. **Migrate and seed production (Neon)** (DEPLOYMENT.md §3). A read-only backup was taken on 2026-12-14 (`backups/prod-2026-12-14.dump`, 64 entries covering all nine v1 tables, verified with `pg_restore --list`). If users sign up or save anything after that date, take a fresh backup immediately before migrating: the v2 migration removes v1's fabricated fields.
2. **Deploy** by merging `admitiq-v2` into `main` (or promoting a preview), with a new `NEXTAUTH_SECRET` set in Vercel.
3. **Optional, paid:** set `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in Vercel, with a spend limit on the Anthropic console.
4. **Ongoing data work:** verify the 2026-27 fees of each institution from its official fee page through the admin desk.

## Local environment notes

- The dev and test databases run on an isolated PostgreSQL 18 cluster on port 5433 (`admitiq_dev`, `admitiq_test`, `admitiq_rehearsal`). Data directory: `C:/Users/dsjam/admitiq-pgdata`.
- `.env` and `.env.local` point `DATABASE_URL` at the local dev database. The production URL is kept under `PROD_DATABASE_URL`, which nothing in the app reads.
- Production has no user accounts: the v1 demo account (`demo@example.com`, whose password had been published) was deleted on 2026-12-14. Create the first production admin with the seed (DEPLOYMENT.md §3, step 5).
- A local-only admin account (`admin@admitiq.localhost`) exists in the dev database. Its password is in the git-ignored `.env`.
