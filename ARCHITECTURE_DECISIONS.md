# Architecture decisions

Short records of the decisions that shaped v2. Each record gives the context, the decision and its consequences.

### ADR-1 · Keep Next.js and PostgreSQL; upgrade instead of replacing
The v1 stack (Next.js 14, next-auth 4, Prisma, Neon) was sound but carried critical advisories. **Decision:**
- Upgrade to Next.js 16, React 19, zod 4 and TypeScript 6. TypeScript 7 is blocked by the eslint-config-next peer range.
- Keep Prisma 5 and next-auth 4 (credentials).
- Add npm `overrides` for vulnerable transitive packages.

**Consequence:** `npm audit` reports 0 vulnerabilities, and existing users and hosting are kept.

### ADR-2 · Provenance on every fact
v1 mixed invented values (ratings, reviews, acceptance rates, cutoffs) with plausible-looking data. **Decision:**
- Every factual row has `status`, `sourceId` and `verifiedAt` (plus `feeStatus` and `feeAcademicYear` for fees).
- VERIFIED requires an official, non-legacy source. This is enforced in the admin service and tested.
- A verified value older than 365 days is shown as "may be outdated".
- Fabricated fields were dropped in the migration.

**Consequence:** most legacy values honestly show "Unverified" until they are re-checked.

### ADR-3 · Prisma migrations with a baseline
Production was created with `db push`. **Decision:** `0_init` is the legacy schema, applied in production with `migrate resolve --applied`. `20261214000000_v2_provenance` is a hand-written, data-preserving migration, rehearsed on legacy-shaped data. **Consequence:** schema changes are reviewable SQL, and production migration is an explicit owner step.

### ADR-4 · Search in PostgreSQL (pg_trgm), not a search service
The catalogue is small (tens to low thousands of institutions). **Decision:** one SQL query with trigram similarity, `COUNT(*) OVER()` and facets. **Consequence:** there is no extra cost or sync job. Revisit (Typesense or Meilisearch) only beyond about 50k programmes.

### ADR-5 · Deterministic first, language model optional
A model that guesses would contradict ADR-2. **Decision:**
- Parsing, filtering, eligibility and scoring are plain code.
- When enabled, the LLM only (a) extracts criteria, which are then validated against the vocabulary, and (b) rephrases an answer from retrieved facts.
- A guard discards rephrasings that name institutions outside the facts.
- Any provider error falls back to the deterministic answer.

**Consequence:** the product works fully with no API key and no cost. Enabling the model improves phrasing and understanding of unusual wording, not the facts.

### ADR-6 · No admission-probability prediction
There is no reliable public data on category-wise cutoffs across counselling rounds for these institutions. **Decision:**
- Show eligibility against the requirements on file, explicitly "not admission".
- Show an explainable match score with coverage.
- Never show a percentage chance.

### ADR-7 · Rate limiting in Postgres
**Decision:** a fixed-window upsert on the `rate_limits` table. It fails open if the database is unavailable. **Consequence:** no Redis bill. The extra write per request is acceptable at this scale.

### ADR-8 · Public discovery, optional accounts
**Decision:** search, profiles, compare, the matcher and the assistant need no account. The comparison tray lives in localStorage, and the anonymous assistant uses a hashed cookie. Accounts add a persistent shortlist, saved comparisons, a profile, history, export and deletion.

### ADR-9 · Server components read services directly
**Decision:** pages call services in-process. The same services back the JSON API used by the interactive client components and any external client. **Consequence:** fewer round trips, and one place for validation and authorisation.

### ADR-10 · Data acquisition by hand from official sources; no scraping
Aggregator sites have unclear licences and accuracy. **Decision:**
- Data comes from official institution, government (NIRF, AISHE, UGC, AICTE) and exam-body pages.
- It is entered through the admin desk or the validated CSV importer; imports are always UNVERIFIED.
- Every source URL and retrieval date is stored.
