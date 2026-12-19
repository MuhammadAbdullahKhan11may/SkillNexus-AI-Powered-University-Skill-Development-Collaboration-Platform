-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "avatar_color" AS ENUM ('purple', 'teal', 'orange', 'blue', 'pink', 'green');

-- CreateEnum
CREATE TYPE "gap_status" AS ENUM ('matched', 'below', 'missing');

-- CreateEnum
CREATE TYPE "roadmap_source" AS ENUM ('demo', 'ai');

-- CreateEnum
CREATE TYPE "roadmap_archive_reason" AS ENUM ('superseded', 'invalidated');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "deactivated_at" TIMESTAMPTZ(3),
    "tokens_valid_after" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "user_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "education" VARCHAR(150) NOT NULL DEFAULT '',
    "bio" VARCHAR(500) NOT NULL DEFAULT '',
    "avatar" TEXT,
    "avatar_color" "avatar_color" NOT NULL DEFAULT 'purple',
    "discoverable" BOOLEAN NOT NULL DEFAULT false,
    "career_id" VARCHAR(64),
    "current_analysis_id" UUID,
    "active_roadmap_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "skills" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(64) NOT NULL,

    CONSTRAINT "skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interests" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(64) NOT NULL,

    CONSTRAINT "interests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "careers" (
    "id" VARCHAR(64) NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "category" VARCHAR(64) NOT NULL,
    "color" VARCHAR(32) NOT NULL,
    "icon" VARCHAR(32) NOT NULL,
    "display_order" SMALLINT NOT NULL,

    CONSTRAINT "careers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "career_skills" (
    "career_id" VARCHAR(64) NOT NULL,
    "skill_id" INTEGER NOT NULL,
    "required_level" SMALLINT NOT NULL,
    "position" SMALLINT NOT NULL,

    CONSTRAINT "career_skills_pkey" PRIMARY KEY ("career_id","skill_id")
);

-- CreateTable
CREATE TABLE "user_skills" (
    "user_id" UUID NOT NULL,
    "skill_id" INTEGER NOT NULL,
    "level" SMALLINT NOT NULL,
    "position" SMALLINT NOT NULL,

    CONSTRAINT "user_skills_pkey" PRIMARY KEY ("user_id","skill_id")
);

-- CreateTable
CREATE TABLE "user_interests" (
    "user_id" UUID NOT NULL,
    "interest_id" INTEGER NOT NULL,
    "position" SMALLINT NOT NULL,

    CONSTRAINT "user_interests_pkey" PRIMARY KEY ("user_id","interest_id")
);

-- CreateTable
CREATE TABLE "skill_gap_analyses" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "career_id" VARCHAR(64) NOT NULL,
    "career_title" VARCHAR(100) NOT NULL,
    "matched_count" SMALLINT NOT NULL,
    "total_count" SMALLINT NOT NULL,
    "percentage" SMALLINT NOT NULL,
    "analyzed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "invalidated_at" TIMESTAMPTZ(3),

    CONSTRAINT "skill_gap_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skill_gap_analysis_items" (
    "analysis_id" UUID NOT NULL,
    "position" SMALLINT NOT NULL,
    "skill_id" INTEGER NOT NULL,
    "skill_name" VARCHAR(64) NOT NULL,
    "current_level" SMALLINT NOT NULL,
    "target_level" SMALLINT NOT NULL,
    "status" "gap_status" NOT NULL,

    CONSTRAINT "skill_gap_analysis_items_pkey" PRIMARY KEY ("analysis_id","position")
);

-- CreateTable
CREATE TABLE "roadmaps" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "analysis_id" UUID NOT NULL,
    "career_title" VARCHAR(100) NOT NULL,
    "source" "roadmap_source" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archived_at" TIMESTAMPTZ(3),
    "archive_reason" "roadmap_archive_reason",

    CONSTRAINT "roadmaps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roadmap_steps" (
    "id" UUID NOT NULL,
    "roadmap_id" UUID NOT NULL,
    "position" SMALLINT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "duration" VARCHAR(50) NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "roadmap_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roadmap_resources" (
    "id" UUID NOT NULL,
    "step_id" UUID NOT NULL,
    "position" SMALLINT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "url" VARCHAR(2048) NOT NULL,

    CONSTRAINT "roadmap_resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "category_id" INTEGER NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "description" VARCHAR(2000) NOT NULL,
    "member_count" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_skills" (
    "project_id" UUID NOT NULL,
    "skill_id" INTEGER NOT NULL,
    "position" SMALLINT NOT NULL,

    CONSTRAINT "project_skills_pkey" PRIMARY KEY ("project_id","skill_id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_current_analysis_id_key" ON "student_profiles"("current_analysis_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_active_roadmap_id_key" ON "student_profiles"("active_roadmap_id");

-- CreateIndex
CREATE INDEX "student_profiles_career_id_idx" ON "student_profiles"("career_id");

-- CreateIndex
CREATE UNIQUE INDEX "skills_name_key" ON "skills"("name");

-- CreateIndex
CREATE UNIQUE INDEX "interests_name_key" ON "interests"("name");

-- CreateIndex
CREATE UNIQUE INDEX "careers_title_key" ON "careers"("title");

-- CreateIndex
CREATE UNIQUE INDEX "careers_display_order_key" ON "careers"("display_order");

-- CreateIndex
CREATE INDEX "career_skills_skill_id_idx" ON "career_skills"("skill_id");

-- CreateIndex
CREATE UNIQUE INDEX "career_skills_career_id_position_key" ON "career_skills"("career_id", "position");

-- CreateIndex
CREATE INDEX "user_skills_skill_id_user_id_idx" ON "user_skills"("skill_id", "user_id");

-- CreateIndex
CREATE INDEX "user_interests_interest_id_idx" ON "user_interests"("interest_id");

-- CreateIndex
CREATE INDEX "skill_gap_analyses_user_id_analyzed_at_idx" ON "skill_gap_analyses"("user_id", "analyzed_at" DESC);

-- CreateIndex
CREATE INDEX "skill_gap_analyses_career_id_idx" ON "skill_gap_analyses"("career_id");

-- CreateIndex
CREATE INDEX "skill_gap_analysis_items_skill_id_idx" ON "skill_gap_analysis_items"("skill_id");

-- CreateIndex
CREATE UNIQUE INDEX "skill_gap_analysis_items_analysis_id_skill_id_key" ON "skill_gap_analysis_items"("analysis_id", "skill_id");

-- CreateIndex
CREATE INDEX "roadmaps_user_id_created_at_idx" ON "roadmaps"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "roadmaps_analysis_id_idx" ON "roadmaps"("analysis_id");

-- CreateIndex
CREATE UNIQUE INDEX "roadmap_steps_roadmap_id_position_key" ON "roadmap_steps"("roadmap_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "roadmap_resources_step_id_position_key" ON "roadmap_resources"("step_id", "position");

-- CreateIndex
CREATE INDEX "projects_created_at_id_idx" ON "projects"("created_at" DESC, "id");

-- CreateIndex
CREATE INDEX "projects_owner_id_idx" ON "projects"("owner_id");

-- CreateIndex
CREATE INDEX "projects_category_id_idx" ON "projects"("category_id");

-- CreateIndex
CREATE INDEX "project_skills_skill_id_idx" ON "project_skills"("skill_id");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_user_id_idx" ON "password_reset_tokens"("user_id");

-- CreateIndex
CREATE INDEX "password_reset_tokens_expires_at_idx" ON "password_reset_tokens"("expires_at");

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_career_id_fkey" FOREIGN KEY ("career_id") REFERENCES "careers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_current_analysis_id_fkey" FOREIGN KEY ("current_analysis_id") REFERENCES "skill_gap_analyses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_active_roadmap_id_fkey" FOREIGN KEY ("active_roadmap_id") REFERENCES "roadmaps"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "career_skills" ADD CONSTRAINT "career_skills_career_id_fkey" FOREIGN KEY ("career_id") REFERENCES "careers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "career_skills" ADD CONSTRAINT "career_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_skills" ADD CONSTRAINT "user_skills_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_skills" ADD CONSTRAINT "user_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_interests" ADD CONSTRAINT "user_interests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_interests" ADD CONSTRAINT "user_interests_interest_id_fkey" FOREIGN KEY ("interest_id") REFERENCES "interests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_gap_analyses" ADD CONSTRAINT "skill_gap_analyses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_gap_analyses" ADD CONSTRAINT "skill_gap_analyses_career_id_fkey" FOREIGN KEY ("career_id") REFERENCES "careers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_gap_analysis_items" ADD CONSTRAINT "skill_gap_analysis_items_analysis_id_fkey" FOREIGN KEY ("analysis_id") REFERENCES "skill_gap_analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_gap_analysis_items" ADD CONSTRAINT "skill_gap_analysis_items_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roadmaps" ADD CONSTRAINT "roadmaps_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roadmaps" ADD CONSTRAINT "roadmaps_analysis_id_fkey" FOREIGN KEY ("analysis_id") REFERENCES "skill_gap_analyses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roadmap_steps" ADD CONSTRAINT "roadmap_steps_roadmap_id_fkey" FOREIGN KEY ("roadmap_id") REFERENCES "roadmaps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roadmap_resources" ADD CONSTRAINT "roadmap_resources_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "roadmap_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "interests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_skills" ADD CONSTRAINT "project_skills_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_skills" ADD CONSTRAINT "project_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ─────────────────────────────────────────────────────────────────────────────
-- Hand-written CHECK constraints (not expressible in the Prisma schema).
-- They enforce approved business rules at the database level.
-- ─────────────────────────────────────────────────────────────────────────────

-- Emails are stored normalised to lowercase.
ALTER TABLE "users" ADD CONSTRAINT "users_email_lowercase_chk" CHECK ("email" = lower("email"));

-- Proficiency levels are 1–5; a gap item's current level may be 0 (missing).
ALTER TABLE "user_skills" ADD CONSTRAINT "user_skills_level_chk" CHECK ("level" BETWEEN 1 AND 5);
ALTER TABLE "career_skills" ADD CONSTRAINT "career_skills_required_level_chk" CHECK ("required_level" BETWEEN 1 AND 5);
ALTER TABLE "skill_gap_analysis_items" ADD CONSTRAINT "skill_gap_analysis_items_current_level_chk" CHECK ("current_level" BETWEEN 0 AND 5);
ALTER TABLE "skill_gap_analysis_items" ADD CONSTRAINT "skill_gap_analysis_items_target_level_chk" CHECK ("target_level" BETWEEN 1 AND 5);

-- Readiness = matched / total × 100.
ALTER TABLE "skill_gap_analyses" ADD CONSTRAINT "skill_gap_analyses_counts_chk" CHECK ("total_count" > 0 AND "matched_count" BETWEEN 0 AND "total_count");
ALTER TABLE "skill_gap_analyses" ADD CONSTRAINT "skill_gap_analyses_percentage_chk" CHECK ("percentage" BETWEEN 0 AND 100);

-- Member count starts at 1 (the owner).
ALTER TABLE "projects" ADD CONSTRAINT "projects_member_count_chk" CHECK ("member_count" >= 1);

-- Archived roadmaps always record why; active ones have neither field.
ALTER TABLE "roadmaps" ADD CONSTRAINT "roadmaps_archive_consistency_chk" CHECK (("archived_at" IS NULL) = ("archive_reason" IS NULL));

-- A step is completed exactly when it has a completion time.
ALTER TABLE "roadmap_steps" ADD CONSTRAINT "roadmap_steps_completion_chk" CHECK ("completed" = ("completed_at" IS NOT NULL));

-- Reset tokens expire after they are created.
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_expiry_chk" CHECK ("expires_at" > "created_at");

-- Ordering positions are non-negative.
ALTER TABLE "career_skills" ADD CONSTRAINT "career_skills_position_chk" CHECK ("position" >= 0);
ALTER TABLE "user_skills" ADD CONSTRAINT "user_skills_position_chk" CHECK ("position" >= 0);
ALTER TABLE "user_interests" ADD CONSTRAINT "user_interests_position_chk" CHECK ("position" >= 0);
ALTER TABLE "skill_gap_analysis_items" ADD CONSTRAINT "skill_gap_analysis_items_position_chk" CHECK ("position" >= 0);
ALTER TABLE "roadmap_steps" ADD CONSTRAINT "roadmap_steps_position_chk" CHECK ("position" >= 0);
ALTER TABLE "roadmap_resources" ADD CONSTRAINT "roadmap_resources_position_chk" CHECK ("position" >= 0);
ALTER TABLE "project_skills" ADD CONSTRAINT "project_skills_position_chk" CHECK ("position" >= 0);
