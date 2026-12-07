-- Where people pay in person (plan 2026-12-07-001 U4, KTD-11): the words
-- the booking page finishes "Pay …" with. Additive with a default of
-- 'at the desk', what the page said before, so a business that never sets
-- it (with or without a rules row) reads as today.

-- AlterTable
ALTER TABLE "BookingRules" ADD COLUMN     "payInPersonPlace" TEXT NOT NULL DEFAULT 'at the desk';
