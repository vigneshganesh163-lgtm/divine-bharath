-- DropIndex
DROP INDEX "enquiry_follow_ups_next_follow_up_at_idx";

-- AlterTable
ALTER TABLE "enquiry_follow_ups" ADD COLUMN     "completed_at" TIMESTAMP(3),
ADD COLUMN     "is_completed" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "enquiry_internal_notes" (
    "id" UUID NOT NULL,
    "enquiry_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "note" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "enquiry_internal_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "astrology_enquiry_details" (
    "id" UUID NOT NULL,
    "enquiry_id" UUID NOT NULL,
    "consultation_type" VARCHAR(80),
    "birth_date" DATE NOT NULL,
    "birth_time" VARCHAR(16),
    "birth_place" VARCHAR(200) NOT NULL,
    "request_description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "astrology_enquiry_details_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "yoga_wellness_enquiry_details" (
    "id" UUID NOT NULL,
    "enquiry_id" UUID NOT NULL,
    "requested_program" VARCHAR(200) NOT NULL,
    "preferred_schedule" VARCHAR(150) NOT NULL,
    "enquiry_description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "yoga_wellness_enquiry_details_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "enquiry_internal_notes_enquiry_id_created_at_idx" ON "enquiry_internal_notes"("enquiry_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "astrology_enquiry_details_enquiry_id_key" ON "astrology_enquiry_details"("enquiry_id");

-- CreateIndex
CREATE UNIQUE INDEX "yoga_wellness_enquiry_details_enquiry_id_key" ON "yoga_wellness_enquiry_details"("enquiry_id");

-- CreateIndex
CREATE INDEX "enquiry_follow_ups_is_completed_next_follow_up_at_idx" ON "enquiry_follow_ups"("is_completed", "next_follow_up_at");

-- AddForeignKey
ALTER TABLE "enquiry_internal_notes" ADD CONSTRAINT "enquiry_internal_notes_enquiry_id_fkey" FOREIGN KEY ("enquiry_id") REFERENCES "enquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry_internal_notes" ADD CONSTRAINT "enquiry_internal_notes_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "admin_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "astrology_enquiry_details" ADD CONSTRAINT "astrology_enquiry_details_enquiry_id_fkey" FOREIGN KEY ("enquiry_id") REFERENCES "enquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "yoga_wellness_enquiry_details" ADD CONSTRAINT "yoga_wellness_enquiry_details_enquiry_id_fkey" FOREIGN KEY ("enquiry_id") REFERENCES "enquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Integrity constraints for Astrology and Yoga & Wellness enquiry details
ALTER TABLE "astrology_enquiry_details"
  ADD CONSTRAINT "chk_astrology_birth_time_format"
  CHECK ("birth_time" IS NULL OR "birth_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

ALTER TABLE "astrology_enquiry_details"
  ADD CONSTRAINT "chk_astrology_birth_place_nonempty"
  CHECK (length(trim("birth_place")) > 0);

ALTER TABLE "yoga_wellness_enquiry_details"
  ADD CONSTRAINT "chk_yoga_program_schedule_nonempty"
  CHECK (length(trim("requested_program")) > 0 AND length(trim("preferred_schedule")) > 0);
