-- Draft states (DEC-308 follow-up): a Confirm takes a draft into SAVING
-- atomically, and it ends CONFIRMED or FAILED with what the write said.
-- FAILED keeps whether nothing was written (canRetry), so only then can
-- Confirm take it again. Additive only: the previous API never writes
-- or reads the new values.
ALTER TYPE "AskAiDraftStatus" ADD VALUE IF NOT EXISTS 'SAVING';
ALTER TYPE "AskAiDraftStatus" ADD VALUE IF NOT EXISTS 'FAILED';
ALTER TABLE "AskAiDraft" ADD COLUMN "canRetry" BOOLEAN NOT NULL DEFAULT false;

-- Home's Done today: Undo marks the row instead of deleting it, so the
-- day's cap counts writes made, not rows left.
ALTER TABLE "HomeDone" ADD COLUMN "undoneAt" TIMESTAMP(3);
