-- A batch's own short line, said under its name on the site's batch cards
-- (DEC-317: the gym looks' boards draw one). Additive; null: none said.
ALTER TABLE "ClassBatch" ADD COLUMN "description" TEXT;
ALTER TABLE "ClassBatch" ADD CONSTRAINT "ClassBatch_description_check"
    CHECK ("description" IS NULL OR char_length("description") <= 140);
