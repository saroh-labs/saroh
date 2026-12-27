-- When a batch place frees up (DEC-315 follow-up): email the next person and
-- hold it for 12 hours (OFFER, the default), or add them straight away (AUTO).
ALTER TABLE "BatchSettings" ADD COLUMN "freedPlace" TEXT NOT NULL DEFAULT 'OFFER';
ALTER TABLE "ClassBatch" ADD COLUMN "freedPlace" TEXT;
ALTER TABLE "BatchEnrollment" ADD COLUMN "offeredUntil" TIMESTAMP(3);

ALTER TABLE "BatchSettings" ADD CONSTRAINT "BatchSettings_freedPlace_check" CHECK ("freedPlace" IN ('OFFER', 'AUTO'));
ALTER TABLE "ClassBatch" ADD CONSTRAINT "ClassBatch_freedPlace_check" CHECK ("freedPlace" IS NULL OR "freedPlace" IN ('OFFER', 'AUTO'));
ALTER TABLE "BatchEnrollment" DROP CONSTRAINT "BatchEnrollment_status_check";
ALTER TABLE "BatchEnrollment" ADD CONSTRAINT "BatchEnrollment_status_check" CHECK ("status" IN ('PENDING', 'ACTIVE', 'WAITING', 'OFFERED', 'ENDED'));
