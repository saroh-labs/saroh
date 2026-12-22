-- Check-in emails (DEC-313): the owner's email per flagged visit, once, and
-- the evening summary's high-water mark.
ALTER TABLE "Visit" ADD COLUMN "ownerToldAt" TIMESTAMP(3);
ALTER TABLE "CheckInSettings" ADD COLUMN "summaryThrough" TIMESTAMP(3);
