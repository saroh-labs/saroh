-- Data the gym looks draw (DEC-318): a plan's feature lines and the one
-- highlighted plan; a class's level and discipline. All additive.
ALTER TABLE "SubscriptionPlan" ADD COLUMN "features" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "SubscriptionPlan" ADD COLUMN "highlighted" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Service" ADD COLUMN "level" TEXT;
ALTER TABLE "Service" ADD COLUMN "category" TEXT;
ALTER TABLE "Service" ADD CONSTRAINT "Service_level_check"
    CHECK ("level" IS NULL OR "level" IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL_LEVELS'));
