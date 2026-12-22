-- Step 7: Extend WebsiteContent with Hero subtitle, Why Choose Us cards, and Running Quotes
-- Additive, zero-data-loss migration reusing existing website_contents table.

ALTER TABLE "website_contents"
  ADD COLUMN IF NOT EXISTS "hero_subtitle" VARCHAR(300) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "why_choose_heading" VARCHAR(250) NOT NULL DEFAULT 'Everything you need for your spiritual journey, all in one place.',
  ADD COLUMN IF NOT EXISTS "why_choose_description" VARCHAR(1000) NOT NULL DEFAULT 'Experience India''s sacred traditions with verified experts, transparent guidance, and authentic devotion.',
  ADD COLUMN IF NOT EXISTS "why_choose_cards_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "running_quotes_json" JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Populate approved default Why Choose Us cards and Running Quotes on existing default_home row only if empty
UPDATE "website_contents"
SET
  "hero_subtitle" = CASE WHEN "hero_subtitle" = '' THEN 'Wisdom · Wellness · Devotion' ELSE "hero_subtitle" END,
  "why_choose_cards_json" = CASE
    WHEN "why_choose_cards_json" = '[]'::jsonb THEN
      '[
        {"id":"why-all-in-one","title":"All-in-One Platform","description":"Multiple spiritual services and experiences under one roof.","displayOrder":1,"isVisible":true},
        {"id":"why-verified-experts","title":"Verified Experts","description":"Connect with practitioners whose credentials and profiles are reviewed.","displayOrder":2,"isVisible":true},
        {"id":"why-traditional-wisdom","title":"Traditional Wisdom","description":"Explore India''s spiritual knowledge, culture and heritage.","displayOrder":3,"isVisible":true},
        {"id":"why-personalised-guidance","title":"Personalised Guidance","description":"Find services and consultations suited to your needs.","displayOrder":4,"isVisible":true},
        {"id":"why-holistic-growth","title":"Holistic Growth","description":"Support your spiritual, personal and lifestyle journey.","displayOrder":5,"isVisible":true},
        {"id":"why-accessible-everywhere","title":"Accessible Everywhere","description":"Explore knowledge, services and experiences from anywhere.","displayOrder":6,"isVisible":true}
      ]'::jsonb
    ELSE "why_choose_cards_json"
  END,
  "running_quotes_json" = CASE
    WHEN "running_quotes_json" = '[]'::jsonb THEN
      '[
        {"id":"quote-loka-samasta","quoteText":"Loka Samasta Sukhino Bhavantu — May all beings everywhere be happy and free","attribution":"Vedic Peace Invocation","displayOrder":1,"isActive":true},
        {"id":"quote-yogah-karmasu","quoteText":"Yogah Karmasu Kaushalam — Excellence in action is Yoga","attribution":"Bhagavad Gita 2.50","displayOrder":2,"isActive":true},
        {"id":"quote-asato-ma","quoteText":"Asato Ma Sadgamaya, Tamaso Ma Jyotirgamaya — Lead us from darkness to light","attribution":"Brihadaranyaka Upanishad","displayOrder":3,"isActive":true},
        {"id":"quote-anbe-sivam","quoteText":"Anbe Sivam — Love and compassion are the highest expression of the Divine","attribution":"Tirumular (Tirumandiram)","displayOrder":4,"isActive":true},
        {"id":"quote-satyameva-jayate","quoteText":"Satyameva Jayate — Truth alone triumphs","attribution":"Mundaka Upanishad","displayOrder":5,"isActive":true}
      ]'::jsonb
    ELSE "running_quotes_json"
  END,
  "visibility_json" = "visibility_json"
    || jsonb_build_object(
         'showWhyChooseSection', COALESCE(("visibility_json"->>'showWhyChooseSection')::boolean, true),
         'showRunningQuotes', COALESCE(("visibility_json"->>'showRunningQuotes')::boolean, true)
       )
WHERE "key" = 'default_home';
