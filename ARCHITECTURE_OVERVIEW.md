# Architecture overview

AdmitIQ v2 is one Next.js 16 application (App Router) backed by PostgreSQL. There are no other services. The optional language model is called from the server only.

```
Browser ──► Next.js pages (server components)  ─┐
        └─► /api/* route handlers ──────────────┤
                                                ▼
                          src/server/services/*   (database access, validation)
                          src/server/domain/*     (pure logic: parser, eligibility, scoring)
                          src/server/ai/*         (assistant orchestration, optional LLM)
                                                ▼
                                Prisma ──► PostgreSQL (pg_trgm)
```

## Layers

| Layer | Path | Responsibility |
|---|---|---|
| Pages | `src/app/**/page.tsx` | Server components read services directly (no HTTP round trip). Interactive parts are client components next to them (`Discover.tsx`, `CompareWorkspace.tsx`, `Recommender.tsx`, `Assistant.tsx`, `Dashboard.tsx`, admin editors). |
| API | `src/app/api/**/route.ts` | Thin handlers. They are wrapped in `route()` (`src/server/http.ts`), which provides the `{data, meta}` / `{error}` envelope, zod validation (400), logging, and a 500 with a reference id. They also run auth guards (`requireUser`, `requireAdmin`) and Postgres-backed rate limits. |
| Services | `src/server/services` | `search` (single-SQL faceted search with trigram fuzzy matching), `colleges`, `catalog` (courses, exams), `recommendations`, `students` (owner-scoped data), `admin` (edits, provenance rules, reports, CSV import, audit). |
| Domain | `src/server/domain` | Pure, unit-tested functions: `parser` (natural language to criteria), `eligibility` (rules to outcomes), `recommend` (explainable weighted scoring). |
| AI | `src/server/ai` | `assistant.ts` orchestrates: parse, then optional LLM extraction validated against the vocabulary, then deterministic retrieval and scoring, then optional LLM phrasing checked by a hallucination guard, then persistence. `provider.ts` holds the Anthropic implementation and a `setProvider` test hook. |
| Lib | `src/lib` | Taxonomy, provenance (statuses and staleness), formatting, logger, auth options, rate limiter, Prisma singleton. |

## Data model (main entities)

- **College** has many **Program** rows (table `courses`). Each programme has many **EligibilityRule** rows and links to **Exam** through **ProgramExam**.
- **Ranking**, **Accreditation**, **PlacementStat**, **CollegeFacility**, **Scholarship** and **AdmissionEvent** each belong to a college.
- **DataSource** holds the URL, kind and retrieval date. Every factual record carries `status` (VERIFIED, UNVERIFIED, OUTDATED or DISPUTED), plus `sourceId` and `verifiedAt`. Fees carry their own `feeStatus`, `feeSourceId` and `feeAcademicYear`.
- **Student-owned data:** User (role), StudentProfile, SavedCollege (status and note), SavedComparison with ComparisonItem, SearchHistory, RecentView, Conversation with Message. All of it cascades on account deletion.
- **Operations:** DataReport, AuditLog, ImportJob, RateLimit.

## Key flows

- **Search:** `GET /api/colleges` runs one CTE query that filters programmes (stream, level, specialisation, exam, budget computed on annual-or-estimated fee) and institutions (state, city, type, fuzzy name), and joins the NIRF rank in the relevant category. Facets come from the same filtered set. Sorting by rank never mixes NIRF categories.
- **Eligibility:** structured rules are evaluated on the server (for matches and the assistant) and in the browser (the profile checker). Both use the same pure function. An unverified rule is never reported as satisfied.
- **Recommendations:** hard filters come first (stream, course, state). Then a weighted mean is taken over the factors with data, and coverage is reported. Reasons, trade-offs, unknowns and "verify" notes come with every result.
- **Assistant:** conversation context (criteria, last results, academics) is stored server-side per conversation. Ownership is checked by user id, or for anonymous visitors by a hashed httpOnly cookie.

## Security boundaries

- The session is a next-auth JWT. The user and role are **re-read from the database** for every protected request.
- Student data access is always `where: { userId: session.user.id, ... }`. Ids supplied by the client are never used alone.
- Admin pages return 404 and admin APIs return 403 for non-admins.
- The LLM receives only the student's message, short recent turns, the allowed vocabulary and the retrieved facts. It never receives emails, names or account data.
