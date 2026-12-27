-- A batch's times end with it (DEC-315): which weekly times the batch added
-- itself, and the days it ran when it was stopped. Additive.
ALTER TABLE "AvailabilityRule" ADD COLUMN "madeByBatch" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ClassBatch" ADD COLUMN "stoppedDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- A linked time no older than its batch was added by it.
UPDATE "AvailabilityRule" r
SET "madeByBatch" = true
FROM "ClassBatch" b
WHERE r."batchId" = b."id" AND r."createdAt" >= b."createdAt";

UPDATE "ClassBatch" b
SET "stoppedDays" = ARRAY(
    SELECT DISTINCT r."dayOfWeek" FROM "AvailabilityRule" r WHERE r."batchId" = b."id"
)
WHERE b."status" = 'STOPPED';
