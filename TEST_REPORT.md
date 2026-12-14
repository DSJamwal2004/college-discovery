# Test report

_Run on 2026-12-14, branch `admitiq-v2`, Windows 11, Node 22, PostgreSQL 18 (isolated local cluster, database `admitiq_test`)._

## Results

| Check | Command | Result |
|---|---|---|
| Dependency audit | `npm audit` | **0 vulnerabilities** |
| Type check | `npm run typecheck` | **pass**, 0 errors |
| Lint | `npm run lint` (eslint-config-next 16, React Compiler rules) | **pass**, 0 problems |
| Unit tests | `npm run test:unit` | **32 / 32 pass** |
| Integration tests | `npm run test:integration` | **47 / 47 pass** |
| All tests, run twice in a row (repeatability) | `npm test` | **79 / 79 pass** both times |
| Production build | `npm run build` | **pass**: 58 routes compiled |
| Browser walkthrough | Claude in-app browser against `next dev` with the local dev database | **pass**, after the fixes listed below |

## What the suites cover

**Unit** (`tests/unit`): pure domain logic.
- **Parser (16 tests).** Lakh and crore amounts; "LPA" salaries are not budgets; "near <city>"; college aliases; references such as "the first two"; refinements; academics and exam ranks; "my cat" is not the CAT exam.
- **Eligibility (10 tests).** An unverified rule is never "satisfied"; stale verification counts as unverified; missing data gives NEEDS_INFO.
- **Scorer (6 tests).** Unknown fees are not guessed; NIRF counts only when verified; user weights apply.

**Integration** (`tests/integration`): route handlers are called directly against a real, migrated and seeded Postgres database. Session and cookies are mocked in `tests/setup.ts`.
- **Public API (13 tests):**
  - Every search hit respects its filters and budget, including exam filters.
  - Fuzzy search finds "iit bombai".
  - NIRF ordering never mixes categories, and unranked institutions come last.
  - Pagination has no overlap; invalid enums return 400; SQL-like input is inert.
  - Profiles carry provenance; unknown slugs return 404; compare accepts at most 4.
  - Courses and exams can be browsed without a college.
  - Recommendations carry explanations and coverage, never a probability.
- **Isolation and authentication (10 tests):**
  - Every `/api/me/*` route returns 401 without a session.
  - Registration validates input, rejects duplicates and stores a bcrypt hash; a client cannot self-assign ADMIN.
  - Registration is rate-limited (429).
  - One user cannot read, edit or delete another's shortlist, comparisons, history or export.
  - Account deletion needs the email as confirmation and cascades.
- **Admin (9 tests):**
  - Anonymous users get 401 and students 403 on every admin API.
  - A revoked admin loses access immediately.
  - VERIFIED is refused without an official source, and refused with only the legacy source.
  - Verification stamps `verifiedAt` and writes an audit entry.
  - `javascript:` URLs are rejected.
  - Editing a verified fee resets it to unverified.
  - The report → resolve → disputed workflow works.
  - CSV import: a dry run writes nothing; the real run imports valid rows as UNVERIFIED with audit entries; duplicates and bad rows are reported per row; re-importing updates rather than duplicates; missing columns are rejected.
- **Assistant (10 tests):**
  - Results come only from the database and satisfy the filters.
  - Follow-ups ("compare the first two") resolve against the previous results.
  - Eligibility answers never claim admission; nothing found means no invented results.
  - Conversations are isolated per user and per anonymous cookie, and only the cookie's hash is stored.
  - Input is validated.
  - With a mock LLM:
    - Grounded rephrasing is used.
    - A rephrasing that names an institution outside the facts is discarded.
    - A provider exception falls back to the deterministic answer.
    - Extracted criteria outside the vocabulary are ignored.
- **Data integrity (5 tests):**
  - No fabricated v1 columns or tables remain.
  - Every VERIFIED record has a non-legacy source and a date.
  - NIRF ranks are unique per category and year.
  - Fees are consistent, programmes are classified, and there are no orphans.

## Defects found by testing and fixed

| Found by | Defect | Fix |
|---|---|---|
| Integration test | An exception from the AI provider caused a 500 instead of falling back. | `safely()` wrapper in `assistant.ts`. Failures are logged and the deterministic path continues. |
| Integration test | Unknown enum values in search (`stream=ASTROLOGY`) were silently dropped, so the request returned unfiltered results. | Enum lists are now validated, giving 400. |
| Integration test | The error logger in `route()` could throw if called without a request. | Defensive access. |
| Browser | Duplicate React keys when one eligibility rule yields two checks (VIT "60% in PCM"). | Keys use rule id plus index. |
| Browser | "1 colleges" in suggestions. | Pluralised. |
| Browser | Mobile compare tray covered the results. | Compact tray on small screens, plus bottom padding. |
| Browser | The admin editor's error message appeared off-screen. | It scrolls into view and is announced (`aria-live`). |
| Browser | Admin pages exposed the title "Admin" to non-admins on the 404 page. | Generic title. |
| Lint (React Compiler) | setState inside effects in four components. | Rewritten with derived state and `useSyncExternalStore`. |

## Browser walkthrough (manual, in-app browser)

These steps were done in the in-app browser against `next dev`:

- **Landing page.** It renders with live counts, and autocomplete ("vello") suggests the college and the city.
- **Discover.**
  - Filtering by stream with a ₹3 L budget gives 14 results.
  - Filter chips can be removed, and the estimated-fee marker (≈) and "unverified" labels show.
  - NIRF ranks are labelled with their category.
  - The mobile filter drawer works.
- **Compare.** Two colleges were added via the tray. The side-by-side table shows status marks; NAAC, fees and placements are labelled unverified.
- **College profile and eligibility checker** (72% in Class 12, PCM):
  - The verified PCM rule is shown as met, with its source.
  - The JEE Main requirement asks for data.
  - The unverified 75% rule is shown as "may not meet".
  - The page states that eligibility is not admission.
- **Assistant.**
  - The starter question returned 4 Tamil Nadu colleges with fees and unknowns.
  - The follow-up "what about Karnataka instead?" kept the course and budget.
  - It reported no match and offered relaxations with real counts.
- **Sign-in.** It redirects back to the requested page.
- **Shortlist.** Adding a college and changing its status to "Applying" persisted across a reload.
- **Admin access.**
  - A student gets 404 on `/admin`.
  - After promotion in the database, the admin desk shows real coverage (0% fees verified, 59 fees without a year).
  - The editor refused "Verified" with the legacy source, and the database stayed UNVERIFIED.
  - After demotion, `/admin` returns 404 again without signing out.

## Not covered (known gaps)

- There is no automated browser suite (Playwright). The walkthrough above was manual.
- The real Anthropic API was not called: no key, and no paid usage without approval. The provider is covered with mocks only.
- No load testing was done. Search is one indexed SQL query; this was measured only informally on 20 institutions.
- Production (Neon) migration was rehearsed on a local copy of legacy-shaped data, not on the production database itself, because there is no production backup yet (see DEPLOYMENT.md §3).
- Screen-reader testing was limited to semantic markup review: labels, `aria-live`, roles and a skip link.
