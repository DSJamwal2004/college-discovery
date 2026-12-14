-- AdmitIQ v2: provenance-aware schema.
-- Preserves users, saved colleges, saved comparisons (converted to comparison_items),
-- colleges and courses (same ids), placement stats, facilities.
-- Removes fabricated / context-free legacy data (ratings, review counts, acceptance rate,
-- seeded reviews, highlights, closing ranks). Run `npm run db:backup` BEFORE applying.

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('STUDENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('VERIFIED', 'UNVERIFIED', 'OUTDATED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "SourceKind" AS ENUM ('OFFICIAL_INSTITUTION', 'GOVERNMENT', 'REGULATOR', 'EXAM_BODY', 'LEGACY_IMPORT', 'ADMIN_ENTRY');

-- CreateEnum
CREATE TYPE "DegreeLevel" AS ENUM ('DIPLOMA', 'UNDERGRADUATE', 'POSTGRADUATE', 'DOCTORAL', 'CERTIFICATE');

-- CreateEnum
CREATE TYPE "Qualification" AS ENUM ('CLASS_12', 'GRADUATION');

-- CreateEnum
CREATE TYPE "ShortlistStatus" AS ENUM ('CONSIDERING', 'SHORTLISTED', 'APPLYING', 'APPLIED', 'DROPPED');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'RESOLVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('COMPLETED', 'PARTIAL', 'FAILED');

-- CreateTable
CREATE TABLE "student_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "streams" "CollegeCategory"[],
    "degreeLevel" "DegreeLevel",
    "interests" TEXT[],
    "preferredStates" TEXT[],
    "maxAnnualBudget" INTEGER,
    "class12Percent" DOUBLE PRECISION,
    "class12Subjects" TEXT[],
    "graduationPercent" DOUBLE PRECISION,
    "examScores" JSONB,
    "weights" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_sources" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "publisher" TEXT,
    "url" TEXT NOT NULL,
    "kind" "SourceKind" NOT NULL,
    "retrievedAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exams" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,
    "conductingBody" TEXT,
    "website" TEXT,
    "level" TEXT NOT NULL,
    "streams" "CollegeCategory"[],
    "description" TEXT,
    "scoreType" TEXT,
    "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "sourceId" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_exams" (
    "programId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "notes" TEXT,
    "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "sourceId" TEXT,

    CONSTRAINT "program_exams_pkey" PRIMARY KEY ("programId","examId")
);

-- CreateTable
CREATE TABLE "eligibility_rules" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "qualification" "Qualification" NOT NULL,
    "minPercent" DOUBLE PRECISION,
    "requiredSubjects" TEXT[],
    "examId" TEXT,
    "minExamPercentile" DOUBLE PRECISION,
    "maxExamRank" INTEGER,
    "notes" TEXT,
    "academicYear" TEXT,
    "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "sourceId" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eligibility_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rankings" (
    "id" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "rank" INTEGER,
    "rankBand" TEXT,
    "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "sourceId" TEXT,
    "verifiedAt" TIMESTAMP(3),

    CONSTRAINT "rankings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accreditations" (
    "id" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "grade" TEXT,
    "scope" TEXT,
    "validUntil" TIMESTAMP(3),
    "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "sourceId" TEXT,
    "verifiedAt" TIMESTAMP(3),

    CONSTRAINT "accreditations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scholarships" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "url" TEXT,
    "description" TEXT,
    "amountText" TEXT,
    "eligibilityText" TEXT,
    "collegeId" TEXT,
    "streams" "CollegeCategory"[],
    "academicYear" TEXT,
    "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "sourceId" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scholarships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission_events" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "collegeId" TEXT,
    "examId" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "academicYear" TEXT NOT NULL,
    "url" TEXT,
    "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "sourceId" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comparison_items" (
    "comparisonId" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "comparison_items_pkey" PRIMARY KEY ("comparisonId","collegeId")
);

-- CreateTable
CREATE TABLE "search_history" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "resultCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recent_views" (
    "userId" TEXT NOT NULL,
    "collegeId" TEXT NOT NULL,
    "viewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recent_views_pkey" PRIMARY KEY ("userId","collegeId")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "anonKey" TEXT,
    "title" TEXT,
    "context" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "data" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_reports" (
    "id" TEXT NOT NULL,
    "collegeId" TEXT,
    "programId" TEXT,
    "field" TEXT,
    "message" TEXT NOT NULL,
    "evidenceUrl" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "reporterId" TEXT,
    "resolution" TEXT,
    "resolvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "data_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "changes" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_jobs" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "kind" TEXT NOT NULL,
    "filename" TEXT,
    "status" "ImportStatus" NOT NULL,
    "totalRows" INTEGER NOT NULL,
    "created" INTEGER NOT NULL,
    "updated" INTEGER NOT NULL,
    "failed" INTEGER NOT NULL,
    "errors" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rate_limits" (
    "key" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "rate_limits_pkey" PRIMARY KEY ("key")
);

-- ───── Alter existing tables (additive first) ─────
ALTER TABLE "users" ADD COLUMN "role" "Role" NOT NULL DEFAULT 'STUDENT';

ALTER TABLE "colleges"
  ADD COLUMN "admissionsUrl" TEXT,
  ADD COLUMN "sourceId" TEXT,
  ADD COLUMN "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
  ADD COLUMN "verifiedAt" TIMESTAMP(3);

ALTER TABLE "courses"
  ADD COLUMN "annualFee" INTEGER,
  ADD COLUMN "feeAcademicYear" TEXT,
  ADD COLUMN "feeSourceId" TEXT,
  ADD COLUMN "feeStatus" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
  ADD COLUMN "level" "DegreeLevel",
  ADD COLUMN "sourceId" TEXT,
  ADD COLUMN "specialization" TEXT,
  ADD COLUMN "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
  ADD COLUMN "stream" "CollegeCategory",
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "verifiedAt" TIMESTAMP(3);

ALTER TABLE "placement_stats"
  ADD COLUMN "programScope" TEXT,
  ADD COLUMN "sourceId" TEXT,
  ADD COLUMN "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
  ADD COLUMN "verifiedAt" TIMESTAMP(3),
  ALTER COLUMN "avgPackage" DROP NOT NULL,
  ALTER COLUMN "placementRate" DROP NOT NULL;

ALTER TABLE "saved_colleges"
  ADD COLUMN "note" TEXT,
  ADD COLUMN "status" "ShortlistStatus" NOT NULL DEFAULT 'CONSIDERING',
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "college_facilities" ADD COLUMN "status" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED';

-- ───── Data migration ─────
-- Provenance marker for everything that came from the original seed file.
INSERT INTO "data_sources" ("id", "name", "publisher", "url", "kind", "retrievedAt", "notes")
VALUES ('legacy-seed', 'Legacy seed file (unknown provenance)', NULL, 'urn:admitiq:legacy-seed', 'LEGACY_IMPORT',
        CURRENT_TIMESTAMP, 'Values from the original prisma/seed.ts. No citations were recorded; treat as unverified.')
ON CONFLICT DO NOTHING;

UPDATE "colleges" SET "sourceId" = 'legacy-seed';
UPDATE "placement_stats" SET "sourceId" = 'legacy-seed';
UPDATE "courses" SET "sourceId" = 'legacy-seed', "feeSourceId" = CASE WHEN "fees" IS NOT NULL THEN 'legacy-seed' END;

-- Programme level and stream derived from the degree name and the college's primary stream.
UPDATE "courses" c SET
  "stream" = (CASE WHEN c."degree" ~* '^(b\.?tech|b\.?e\.?|m\.?tech|m\.?e\.?)$' THEN 'ENGINEERING'::"CollegeCategory" WHEN c."degree" ~* '^(b|m)\.?a\.?$' THEN 'ARTS'::"CollegeCategory" WHEN c."degree" ~* '^(b|m)\.?com' THEN 'COMMERCE'::"CollegeCategory" WHEN c."degree" ~* '^(b|m)\.?sc' THEN 'SCIENCE'::"CollegeCategory" WHEN c."degree" ~* '(mba|pgdm|bba|management)' OR c."name" ~* 'management' THEN 'MANAGEMENT'::"CollegeCategory" ELSE col."category" END),
  "level" = (CASE
    WHEN c."degree" ~* '(phd|fellow)' THEN 'DOCTORAL'
    WHEN c."degree" ~* '(^m\.|mba|emba|pgdm|master)' THEN 'POSTGRADUATE'
    WHEN c."degree" ~* 'diploma' THEN 'DIPLOMA'
    ELSE 'UNDERGRADUATE' END)::"DegreeLevel",
  "specialization" = lower(regexp_replace(c."name", '\s*&\s*', ' and ', 'g'))
FROM "colleges" col WHERE col."id" = c."collegeId";

ALTER TABLE "courses" ALTER COLUMN "level" SET NOT NULL, ALTER COLUMN "stream" SET NOT NULL;

-- NAAC grades kept as unverified accreditation records.
INSERT INTO "accreditations" ("id", "collegeId", "body", "grade", "scope", "status", "sourceId")
SELECT 'acc_' || "id", "id", 'NAAC', "naacGrade", 'Institution', 'UNVERIFIED', 'legacy-seed'
FROM "colleges" WHERE "naacGrade" IS NOT NULL;

-- Saved comparisons: fixed A/B/C columns -> ordered join table.
INSERT INTO "comparison_items" ("comparisonId", "collegeId", "position")
SELECT "id", "collegeAId", 0 FROM "saved_comparisons"
UNION ALL SELECT "id", "collegeBId", 1 FROM "saved_comparisons"
UNION ALL SELECT "id", "collegeCId", 2 FROM "saved_comparisons" WHERE "collegeCId" IS NOT NULL
ON CONFLICT DO NOTHING;

-- ───── Remove fabricated / context-free legacy data ─────
ALTER TABLE "reviews" DROP CONSTRAINT "reviews_collegeId_fkey";
ALTER TABLE "reviews" DROP CONSTRAINT "reviews_userId_fkey";
ALTER TABLE "saved_comparisons" DROP CONSTRAINT "saved_comparisons_collegeAId_fkey";
ALTER TABLE "saved_comparisons" DROP CONSTRAINT "saved_comparisons_collegeBId_fkey";
ALTER TABLE "saved_comparisons" DROP CONSTRAINT "saved_comparisons_collegeCId_fkey";
ALTER TABLE "college_highlights" DROP CONSTRAINT "college_highlights_collegeId_fkey";
DROP INDEX "colleges_ranking_idx";
DROP INDEX "colleges_overallRating_idx";

ALTER TABLE "colleges"
  DROP COLUMN "acceptanceRate", DROP COLUMN "avgPackage", DROP COLUMN "coverImage",
  DROP COLUMN "facultyRating", DROP COLUMN "highestPackage", DROP COLUMN "infrastructureRating",
  DROP COLUMN "naacGrade", DROP COLUMN "nbaAccredited", DROP COLUMN "overallRating",
  DROP COLUMN "placementRating", DROP COLUMN "ranking", DROP COLUMN "reviewCount",
  DROP COLUMN "searchVector", DROP COLUMN "totalFees";

ALTER TABLE "courses" DROP COLUMN "cutoffRank", DROP COLUMN "eligibility";

ALTER TABLE "saved_comparisons" DROP COLUMN "collegeAId", DROP COLUMN "collegeBId", DROP COLUMN "collegeCId";

DROP TABLE "reviews";
DROP TABLE "college_highlights";

-- ───── Search: trigram indexes for fuzzy matching & autocomplete ─────
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "colleges_name_trgm_idx" ON "colleges" USING GIN ("name" gin_trgm_ops);
CREATE INDEX "colleges_shortName_trgm_idx" ON "colleges" USING GIN ("shortName" gin_trgm_ops);
CREATE INDEX "colleges_city_trgm_idx" ON "colleges" USING GIN ("city" gin_trgm_ops);
CREATE INDEX "courses_name_trgm_idx" ON "courses" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_userId_key" ON "student_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "data_sources_url_kind_key" ON "data_sources"("url", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "exams_slug_key" ON "exams"("slug");

-- CreateIndex
CREATE INDEX "program_exams_examId_idx" ON "program_exams"("examId");

-- CreateIndex
CREATE INDEX "eligibility_rules_programId_idx" ON "eligibility_rules"("programId");

-- CreateIndex
CREATE UNIQUE INDEX "rankings_collegeId_body_category_year_key" ON "rankings"("collegeId", "body", "category", "year");

-- CreateIndex
CREATE INDEX "accreditations_collegeId_idx" ON "accreditations"("collegeId");

-- CreateIndex
CREATE INDEX "scholarships_collegeId_idx" ON "scholarships"("collegeId");

-- CreateIndex
CREATE INDEX "admission_events_collegeId_idx" ON "admission_events"("collegeId");

-- CreateIndex
CREATE INDEX "admission_events_examId_idx" ON "admission_events"("examId");

-- CreateIndex
CREATE INDEX "search_history_userId_createdAt_idx" ON "search_history"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "recent_views_userId_viewedAt_idx" ON "recent_views"("userId", "viewedAt");

-- CreateIndex
CREATE INDEX "conversations_userId_updatedAt_idx" ON "conversations"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "conversations_anonKey_idx" ON "conversations"("anonKey");

-- CreateIndex
CREATE INDEX "messages_conversationId_createdAt_idx" ON "messages"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "data_reports_status_createdAt_idx" ON "data_reports"("status", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_idx" ON "audit_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- CreateIndex
CREATE INDEX "import_jobs_createdAt_idx" ON "import_jobs"("createdAt");

-- CreateIndex
CREATE INDEX "courses_stream_level_idx" ON "courses"("stream", "level");

-- CreateIndex
CREATE INDEX "courses_specialization_idx" ON "courses"("specialization");

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "colleges" ADD CONSTRAINT "colleges_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_feeSourceId_fkey" FOREIGN KEY ("feeSourceId") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "exams_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_exams" ADD CONSTRAINT "program_exams_programId_fkey" FOREIGN KEY ("programId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_exams" ADD CONSTRAINT "program_exams_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eligibility_rules" ADD CONSTRAINT "eligibility_rules_programId_fkey" FOREIGN KEY ("programId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eligibility_rules" ADD CONSTRAINT "eligibility_rules_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eligibility_rules" ADD CONSTRAINT "eligibility_rules_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rankings" ADD CONSTRAINT "rankings_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rankings" ADD CONSTRAINT "rankings_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accreditations" ADD CONSTRAINT "accreditations_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accreditations" ADD CONSTRAINT "accreditations_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_stats" ADD CONSTRAINT "placement_stats_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scholarships" ADD CONSTRAINT "scholarships_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scholarships" ADD CONSTRAINT "scholarships_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission_events" ADD CONSTRAINT "admission_events_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission_events" ADD CONSTRAINT "admission_events_examId_fkey" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admission_events" ADD CONSTRAINT "admission_events_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comparison_items" ADD CONSTRAINT "comparison_items_comparisonId_fkey" FOREIGN KEY ("comparisonId") REFERENCES "saved_comparisons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comparison_items" ADD CONSTRAINT "comparison_items_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_history" ADD CONSTRAINT "search_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recent_views" ADD CONSTRAINT "recent_views_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recent_views" ADD CONSTRAINT "recent_views_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_reports" ADD CONSTRAINT "data_reports_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_reports" ADD CONSTRAINT "data_reports_programId_fkey" FOREIGN KEY ("programId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_reports" ADD CONSTRAINT "data_reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_reports" ADD CONSTRAINT "data_reports_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
