-- CreateTable
CREATE TABLE "website_contents" (
    "id" UUID NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "hero_title" VARCHAR(200) NOT NULL,
    "hero_description" VARCHAR(1000) NOT NULL,
    "hero_image_url" VARCHAR(500),
    "tagline" VARCHAR(200) NOT NULL,
    "intro_heading" VARCHAR(200) NOT NULL,
    "intro_content" TEXT NOT NULL,
    "about_heading" VARCHAR(200) NOT NULL,
    "about_content" TEXT NOT NULL,
    "footer_summary" VARCHAR(1000) NOT NULL,
    "footer_copyright" VARCHAR(250) NOT NULL,
    "public_phone" VARCHAR(60) NOT NULL,
    "public_email" VARCHAR(255) NOT NULL,
    "public_location" VARCHAR(200) NOT NULL,
    "social_links_json" JSONB NOT NULL,
    "visibility_json" JSONB NOT NULL,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "published_at" TIMESTAMP(3),
    "updated_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "website_contents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_settings" (
    "id" UUID NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "platform_name" VARCHAR(120) NOT NULL,
    "brand_tagline" VARCHAR(200) NOT NULL,
    "support_phone" VARCHAR(60) NOT NULL,
    "support_email" VARCHAR(255) NOT NULL,
    "support_location" VARCHAR(200) NOT NULL,
    "default_timezone" VARCHAR(80) NOT NULL DEFAULT 'Asia/Kolkata',
    "default_language" VARCHAR(10) NOT NULL DEFAULT 'EN',
    "privacy_notice_version" VARCHAR(40) NOT NULL DEFAULT 'v1.0',
    "guest_enquiries_enabled" BOOLEAN NOT NULL DEFAULT true,
    "enquiry_reference_prefix" VARCHAR(10) NOT NULL DEFAULT 'DB',
    "updated_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "website_contents_key_key" ON "website_contents"("key");

-- CreateIndex
CREATE UNIQUE INDEX "platform_settings_key_key" ON "platform_settings"("key");

-- AddForeignKey
ALTER TABLE "website_contents" ADD CONSTRAINT "website_contents_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_settings" ADD CONSTRAINT "platform_settings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
