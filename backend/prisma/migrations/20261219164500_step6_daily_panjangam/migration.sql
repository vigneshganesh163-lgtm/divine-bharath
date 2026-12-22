-- Step 6: Daily Panjangam (Versioned Astronomical Engine, Publications, Overrides, and Coordination Locks)

-- CreateEnum
CREATE TYPE "PanjangamRunStatus" AS ENUM ('SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "PanjangamOverrideStatus" AS ENUM ('APPROVED', 'REVERTED');

-- CreateEnum
CREATE TYPE "PanjangamPublicationEventType" AS ENUM ('AUTO_PUBLISHED', 'ADMIN_PROMOTED', 'OVERRIDE_ACTIVATED', 'OVERRIDE_REVERTED');

-- CreateEnum
CREATE TYPE "PanjangamTriggerSource" AS ENUM ('SCHEDULED_CRON', 'ADMIN_MANUAL', 'SYSTEM_BOOTSTRAP');

-- CreateTable
CREATE TABLE "panjangam_locations" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name_en" VARCHAR(120) NOT NULL,
    "name_ta" VARCHAR(120) NOT NULL,
    "state" VARCHAR(100) NOT NULL,
    "country_code" VARCHAR(8) NOT NULL DEFAULT 'IN',
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "elevation_meters" INTEGER NOT NULL DEFAULT 0,
    "timezone" VARCHAR(80) NOT NULL DEFAULT 'Asia/Kolkata',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "panjangam_locations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "panjangam_locations_coords_chk" CHECK ("latitude" >= -90 AND "latitude" <= 90 AND "longitude" >= -180 AND "longitude" <= 180)
);

-- CreateTable
CREATE TABLE "panjangam_calculation_results" (
    "id" UUID NOT NULL,
    "panjangam_date" DATE NOT NULL,
    "location_id" UUID NOT NULL,
    "calculation_profile" VARCHAR(80) NOT NULL,
    "engine_name" VARCHAR(120) NOT NULL,
    "engine_version" VARCHAR(60) NOT NULL,
    "ephemeris_version" VARCHAR(80) NOT NULL,
    "status" "PanjangamRunStatus" NOT NULL,
    "fencing_token" BIGINT NOT NULL,
    "trigger_source" "PanjangamTriggerSource" NOT NULL,
    "triggered_by_id" UUID,
    "admin_request_id" VARCHAR(120),
    "request_payload_hash" VARCHAR(64),
    "payload_json" JSONB,
    "error_code" VARCHAR(80),
    "error_message" VARCHAR(1000),
    "calculated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "panjangam_calculation_results_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "panjangam_calc_result_status_payload_chk" CHECK (
        ("status" = 'SUCCEEDED' AND "payload_json" IS NOT NULL AND "error_message" IS NULL)
        OR
        ("status" = 'FAILED' AND "payload_json" IS NULL AND "error_message" IS NOT NULL)
    )
);

-- CreateTable
CREATE TABLE "daily_panjangam_publications" (
    "id" UUID NOT NULL,
    "panjangam_date" DATE NOT NULL,
    "location_id" UUID NOT NULL,
    "calculation_profile" VARCHAR(80) NOT NULL,
    "active_result_id" UUID NOT NULL,
    "active_override_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "last_applied_fencing_token" BIGINT NOT NULL DEFAULT 0,
    "published_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_panjangam_publications_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "daily_panjangam_pub_version_chk" CHECK ("version" >= 1)
);

-- CreateTable
CREATE TABLE "panjangam_overrides" (
    "id" UUID NOT NULL,
    "publication_id" UUID NOT NULL,
    "status" "PanjangamOverrideStatus" NOT NULL DEFAULT 'APPROVED',
    "reason" VARCHAR(500) NOT NULL,
    "override_payload_json" JSONB NOT NULL,
    "created_by_id" UUID NOT NULL,
    "reverted_by_id" UUID,
    "reverted_reason" VARCHAR(500),
    "reverted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "panjangam_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "panjangam_publication_events" (
    "id" UUID NOT NULL,
    "publication_id" UUID NOT NULL,
    "event_type" "PanjangamPublicationEventType" NOT NULL,
    "previous_result_id" UUID,
    "new_result_id" UUID NOT NULL,
    "previous_override_id" UUID,
    "new_override_id" UUID,
    "actor_type" "ActorType" NOT NULL,
    "actor_id" UUID,
    "reason" VARCHAR(500),
    "fencing_token" BIGINT,
    "publication_version" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "panjangam_publication_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "panjangam_calculation_locks" (
    "lock_key" VARCHAR(160) NOT NULL,
    "owner_instance_id" VARCHAR(120) NOT NULL,
    "fencing_token" BIGINT NOT NULL DEFAULT 0,
    "lease_expires_at" TIMESTAMP(3) NOT NULL,
    "acquired_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "panjangam_calculation_locks_pkey" PRIMARY KEY ("lock_key")
);

-- CreateIndex
CREATE UNIQUE INDEX "panjangam_locations_code_key" ON "panjangam_locations"("code");
CREATE INDEX "panjangam_locations_is_active_display_order_idx" ON "panjangam_locations"("is_active", "display_order");

-- CreateIndex
CREATE UNIQUE INDEX "panjangam_calculation_results_admin_request_id_key" ON "panjangam_calculation_results"("admin_request_id");
CREATE INDEX "panjangam_calculation_results_panjangam_date_location_id_ca_idx" ON "panjangam_calculation_results"("panjangam_date", "location_id", "calculation_profile", "calculated_at");
CREATE INDEX "panjangam_calculation_results_location_id_panjangam_date_st_idx" ON "panjangam_calculation_results"("location_id", "panjangam_date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "daily_panjangam_publications_active_override_id_key" ON "daily_panjangam_publications"("active_override_id");
CREATE UNIQUE INDEX "daily_panjangam_publications_panjangam_date_location_id_calcu_key" ON "daily_panjangam_publications"("panjangam_date", "location_id", "calculation_profile");
CREATE INDEX "daily_panjangam_publications_location_id_panjangam_date_idx" ON "daily_panjangam_publications"("location_id", "panjangam_date");

-- CreateIndex
CREATE UNIQUE INDEX "panjangam_overrides_id_publication_id_key" ON "panjangam_overrides"("id", "publication_id");
CREATE INDEX "panjangam_overrides_publication_id_created_at_idx" ON "panjangam_overrides"("publication_id", "created_at");

-- CreateIndex
CREATE INDEX "panjangam_publication_events_publication_id_created_at_idx" ON "panjangam_publication_events"("publication_id", "created_at");

-- CreateIndex
CREATE INDEX "panjangam_calculation_locks_lease_expires_at_idx" ON "panjangam_calculation_locks"("lease_expires_at");

-- AddForeignKey
ALTER TABLE "panjangam_calculation_results" ADD CONSTRAINT "panjangam_calculation_results_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "panjangam_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "panjangam_calculation_results" ADD CONSTRAINT "panjangam_calculation_results_triggered_by_id_fkey" FOREIGN KEY ("triggered_by_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_panjangam_publications" ADD CONSTRAINT "daily_panjangam_publications_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "panjangam_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "daily_panjangam_publications" ADD CONSTRAINT "daily_panjangam_publications_active_result_id_fkey" FOREIGN KEY ("active_result_id") REFERENCES "panjangam_calculation_results"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "daily_panjangam_publications" ADD CONSTRAINT "daily_panjangam_publications_active_override_id_fkey" FOREIGN KEY ("active_override_id") REFERENCES "panjangam_overrides"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Composite FK: Guarantees active_override_id belongs to THIS exact publication (allows NULL via MATCH SIMPLE)
ALTER TABLE "daily_panjangam_publications" ADD CONSTRAINT "daily_panjangam_pub_active_override_owner_fkey" FOREIGN KEY ("active_override_id", "id") REFERENCES "panjangam_overrides"("id", "publication_id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "panjangam_overrides" ADD CONSTRAINT "panjangam_overrides_publication_id_fkey" FOREIGN KEY ("publication_id") REFERENCES "daily_panjangam_publications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "panjangam_overrides" ADD CONSTRAINT "panjangam_overrides_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "admin_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "panjangam_overrides" ADD CONSTRAINT "panjangam_overrides_reverted_by_id_fkey" FOREIGN KEY ("reverted_by_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "panjangam_publication_events" ADD CONSTRAINT "panjangam_publication_events_publication_id_fkey" FOREIGN KEY ("publication_id") REFERENCES "daily_panjangam_publications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "panjangam_publication_events" ADD CONSTRAINT "panjangam_publication_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
