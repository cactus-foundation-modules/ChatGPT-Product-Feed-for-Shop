-- OpenAI's two geography fields, and which product attributes feed which extra
-- field. Everything starts empty: nothing new is claimed about a shop until its
-- owner says so, and an attribute is only ever sent if it was picked here -
-- attributes are also where shops keep things no customer should see.
--
-- The attribute ids point at product-attributes-for-shop, which is optional, so
-- they are plain text with no foreign key. An id that no longer exists simply
-- finds no values.
--
-- All DDL is idempotent so run-module-migrations can safely re-apply it.

ALTER TABLE "cpf_settings" ADD COLUMN IF NOT EXISTS "target_countries" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "cpf_settings" ADD COLUMN IF NOT EXISTS "store_country" TEXT;
ALTER TABLE "cpf_settings" ADD COLUMN IF NOT EXISTS "color_attribute_id" TEXT;
ALTER TABLE "cpf_settings" ADD COLUMN IF NOT EXISTS "material_attribute_id" TEXT;
ALTER TABLE "cpf_settings" ADD COLUMN IF NOT EXISTS "length_attribute_id" TEXT;
ALTER TABLE "cpf_settings" ADD COLUMN IF NOT EXISTS "width_attribute_id" TEXT;
ALTER TABLE "cpf_settings" ADD COLUMN IF NOT EXISTS "height_attribute_id" TEXT;
ALTER TABLE "cpf_settings" ADD COLUMN IF NOT EXISTS "description_attribute_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
