# AdmitIQ — Implementation Plan

Derived from `PROJECT_AUDIT.md`. Ordered by user value and dependency. Work happens on branch `admitiq-v2`; production is not touched until the owner approves the migration.

## Guiding decisions

- **Keep the stack, upgrade it.** Next.js App Router + Prisma + PostgreSQL + NextAuth fit the product and the free tiers already in use (Vercel + Neon). Upgrade Next 14 → 16 and next-auth to the patched 4.24.x to clear the critical advisories.
- **Deterministic first, AI second.** Search, filtering, eligibility and scoring are plain code over relational data. The LLM is optional and only (a) extracts criteria from free text and (b) writes explanations from retrieved records. The product works fully without an API key.
- **Provenance everywhere.** No number is shown without a verification badge; unverified ≠ hidden, but it is never presented as fact.
- **Develop against a local database.** A local PostgreSQL database is used for all development and tests; the production Neon database is only migrated with explicit approval and after a backup.

## Phases

| # | Phase | Deliverables |
|---|---|---|
| 1 | Audit (done) | PROJECT_AUDIT, DATA_QUALITY_AUDIT, RISK_REGISTER, ARCHITECTURE_OVERVIEW, PROJECT_STATUS, this plan |
| 2 | Foundation | Dependency upgrade (Next 16, React 19, next-auth 4.24.15, zod 4), remove unused deps, security headers, local DB, `.env.example`, Vitest |
| 3 | Data model | New Prisma schema with provenance (DataSource, VerificationStatus, academic years), Program/Exam/Eligibility/Ranking/Accreditation/Scholarship/PlacementStat, user Profile/Shortlist/History/Conversation, Report, AuditLog, RateLimit; baseline + forward migration that preserves users, saved colleges & comparisons; pg_trgm search indexes |
| 4 | Data pipeline | Backup script (JSON export), legacy-data transform with fabricated fields removed, verified-source registry, CSV/JSON import with validation, duplicate detection and import-job tracking; safe seed that never deletes users |
| 5 | Services & APIs | Search service (composable filters, fuzzy + autocomplete, facets, sort, pagination), college/program/exam services, comparison, shortlist, history, profile, reports, admin CRUD with audit log, rate limiting, health check, consistent error envelope, API docs |
| 6 | Intelligence | Eligibility engine (satisfied / not satisfied / unknown / awaiting verification), explainable recommendation scorer with user-adjustable weights, NL query parser (deterministic) + optional Claude extraction, grounded assistant with conversation context and follow-ups, LLM provider abstraction with failure fallback |
| 7 | Frontend | New design system and visual identity; landing, discover (search + facets + mobile drawer), college profile, courses, exams, compare workspace with charts, recommendations, assistant, dashboard (shortlist, history, profile, data deletion), admin (data quality, colleges, programs, imports, reports, audit) |
| 8 | Quality | Unit tests (parser, eligibility, scoring, validators, import), integration tests against a real Postgres (APIs, authz, isolation, rate limit), browser E2E walk-through, TEST_REPORT |
| 9 | Deployment | CI workflow, DEPLOYMENT guide, production migration runbook with backup, README; deploy only with owner approval |

## Explicit non-goals for this release

- Scraping third-party aggregators.
- Admission probability prediction (no reliable cut-off dataset; would be fabricated).
- User reviews (needs moderation workflow; fake reviews were removed instead).
- Paid search infrastructure (Postgres trigram search is sufficient at this scale).
