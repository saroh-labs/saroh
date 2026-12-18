-- "Use my own website" (DEC-296 B): off for every business until its owner turns it on.
ALTER TABLE "Organization" ADD COLUMN "usesOwnWebsite" BOOLEAN NOT NULL DEFAULT false;
