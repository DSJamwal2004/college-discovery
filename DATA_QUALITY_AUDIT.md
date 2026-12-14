# AdmitIQ — Data Quality Audit

Scope: the 20 institutions and all related rows created by the legacy `prisma/seed.ts` (the only data source the project has ever had).

## 1. Provenance of the legacy data

The seed file contains no citations, URLs, retrieval dates or academic years. Git history shows it was committed in a single "Initial commit". **Every value therefore has unknown provenance.** None of it can be labelled "verified".

## 2. Field-by-field assessment

| Field(s) | Assessment | Action taken in v2 |
|---|---|---|
| name, shortName, slug, city, state | Plausible, checkable public facts | Kept; status `UNVERIFIED` until checked against an official source, then `VERIFIED` with source URL + date |
| website | Plausible official domains | Kept; checked during verification |
| established | Plausible, checkable | Kept as `UNVERIFIED` until checked |
| type (GOVERNMENT/PRIVATE/DEEMED) | Mostly plausible; some debatable (e.g. NMIMS, Manipal = deemed-to-be universities) | Kept with status; corrected where verification shows otherwise |
| description | Marketing prose written by the seed author | Kept, displayed as an "Overview" with the record's verification badge |
| overallRating, facultyRating, infrastructureRating, placementRating, reviewCount | **Fabricated** — no reviews support them | **Removed** (backed up to `backups/`) |
| Review rows (10) | **Fabricated** — same template text on several colleges, authored by the demo account | **Removed** (backed up) |
| acceptanceRate | Fabricated / unsourced (no admissions dataset) | **Removed** (backed up) |
| ranking | Unsourced, mixes categories, no year | **Removed**; replaced by a `Ranking` table that requires body, category, year and source. Populated only with values verified against the official NIRF site |
| naacGrade, nbaAccredited | Unsourced; NBA accredits programmes, not institutions | Moved to an `Accreditation` table with body/grade/status; legacy NAAC grades kept as `UNVERIFIED` |
| totalFees, Course.fees | Unsourced; ambiguous annual vs total; no academic year | Kept as `UNVERIFIED`, re-modelled as `Program.totalFee` with `feeAcademicYear = null` (unknown) and explicit "unverified" UI badge. Not used for "best value" claims |
| totalSeats | Unsourced | Kept as `UNVERIFIED` |
| cutoffRank | Unsourced and missing exam/year/round/category/quota | **Removed** (backed up) — not meaningful without those dimensions |
| PlacementStat rows | Unsourced, no metric definitions, no programme scope | Kept as `UNVERIFIED` with a prominent warning; **excluded** from recommendation scoring and never used to rank |
| CollegeHighlight rows | Unsourced marketing claims ("Research Papers 3,000+") | **Removed** (backed up) |
| CollegeFacility rows | Plausible generic list, unsourced | Kept as `UNVERIFIED` |

## 3. Integrity checks run against legacy data

| Check | Result |
|---|---|
| Duplicate colleges (slug / normalised name) | None found |
| `reviewCount` vs actual review rows | Mismatch on all 20 colleges (e.g. 342 claimed vs 2 rows) — confirms fabrication |
| Same review text across colleges | 2 review templates reused on 5 colleges each |
| Fee units | Mixed: `College.totalFees` annual-looking, `Course.fees` total-looking |
| Course names | Inconsistent naming ("Computer Science & Engineering" / "Computer Science" / "Computer Engineering"); v2 adds a normalised `specialization` used for matching |
| Source URLs | None present |

## 4. v2 data rules (enforced in code)

1. Every fact-bearing row carries `status` (`VERIFIED`, `UNVERIFIED`, `OUTDATED`, `DISPUTED`), an optional `sourceId` → `DataSource` (publisher, URL, retrieved date) and, where time-sensitive, an `academicYear`.
2. `VERIFIED` requires a source; the API rejects `VERIFIED` without one.
3. Missing values stay `null` and are shown as "Not available" — never imputed.
4. Recommendations and eligibility treat unverified rules as "awaiting verification", never as satisfied.
5. Unverified numeric data (fees, placements) is shown with an "Unverified" badge and a link to the official site.
6. Comparisons show the academic year next to each fee; values from different years are flagged as not directly comparable.

## 5. Recommended data sources (by priority)

| Source | Use | Licence / terms notes |
|---|---|---|
| Institution official websites & admission portals | Fees, programmes, eligibility, dates | Facts are not copyrightable; cite and link, do not copy prose; respect robots.txt; manual or low-rate collection |
| NIRF (nirfindia.org, Ministry of Education) | Rankings by category & year; institution-submitted data (median salary, intake) | Public government publication; cite with year and category |
| AISHE (aishe.gov.in) | Master list of institutions with AISHE codes | Public government data |
| UGC / AICTE / NMC / BCI lists | Recognition and approval status | Public regulator lists |
| NAAC (naac.gov.in) | Accreditation grade & validity | Public |
| NTA / exam bodies (jeemain.nta.ac.in, jeeadv.ac.in, iimcat.ac.in, …) | Exam details, eligibility | Public; dates change yearly — store academic year |
| JoSAA / state counselling portals | Closing ranks by round/category/quota | Public; must keep all dimensions |

Commercial aggregators (Shiksha, Careers360, CollegeDunia) were **not** used — their terms prohibit scraping and their figures are not primary sources.

## 6. Verification performed in this release

Official sources were read on 2026-12-14 and recorded in `prisma/data/reference.ts` (each value carries its source URL and retrieval date; the seed writes them to `data_sources`).

| Record type | Verified | Unverified | Source |
|---|---|---|---|
| NIRF 2025 ranks (Engineering, Management) | 19 | 0 | nirfindia.org ranking tables, read in a browser (direct fetch returned 403). The 2026 lists were not yet published (404). PICT Pune is not in the 2025 top 300 and has no rank on file. |
| Eligibility rules | 12 | 40 | Verified: IIT B.Tech PCM requirement and "top 2,50,000 in JEE Main" for 2027-28 (jeeadv.ac.in eligibility page). The 75% Class 12 criterion, BITS/VIT/IIM thresholds and similar rules stay **unverified**: their official pages could not be retrieved reliably (certificate/SSL errors, PDFs that would not load). |
| Exams | 2 (JEE Advanced, CAT) | 11 | jeeadv.ac.in, iimcat.ac.in |
| Programme ↔ exam links | 6 (IIT B.Tech ↔ JEE Advanced) | 43 | jeeadv.ac.in |
| Programme fees | 0 | 59 | None re-checked yet. All legacy fees are shown as "Unverified", with no academic year (unknown). |
| Institution records | 0 | 20 | Identity fixes applied (official names, Bengaluru, SRM → Chennai), but no institution record has yet been marked verified against its official site. |

**What this means for users:** every fee, seat count, placement figure and facility list shown today is labelled *Unverified*. Rankings are verified. Eligibility is partly verified, and the checker never counts an unverified rule as met.

**Next verification work** (admin → Sources → add the official page, then mark records verified):
1. Fee structures for 2026-27 from each institution's official fee page, one source per institution.
2. The NTA JEE Main information bulletin (for the 75% criterion), the BITSAT brochure and the CAT bulletin's eligibility section.
3. NIRF data-capturing submissions (graduate outcomes) to replace the legacy placement figures.
