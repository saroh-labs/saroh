-- QR check-in and visits (DEC-313). Additive only: two new tables the
-- previous API neither reads nor writes. No CheckInSettings row is the
-- Recommended setup (DEC-312).

-- CreateTable
CREATE TABLE "CheckInSettings" (
    "organizationId" TEXT NOT NULL,
    "poster" BOOLEAN NOT NULL DEFAULT true,
    "ownCode" BOOLEAN NOT NULL DEFAULT false,
    "byHand" BOOLEAN NOT NULL DEFAULT true,
    "kiosk" BOOLEAN NOT NULL DEFAULT false,
    "marks" TEXT NOT NULL DEFAULT 'HOUR',
    "windowBefore" INTEGER NOT NULL DEFAULT 60,
    "windowAfter" INTEGER NOT NULL DEFAULT 15,
    "whoMarks" TEXT NOT NULL DEFAULT 'STAFF',
    "credits" TEXT NOT NULL DEFAULT 'JOIN',
    "memberEmail" TEXT NOT NULL DEFAULT 'NONE',
    "ownerNotice" TEXT NOT NULL DEFAULT 'APP',
    "ended" TEXT NOT NULL DEFAULT 'FLAG',
    "posterKey" TEXT NOT NULL,
    "look" JSONB NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CheckInSettings_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "Visit" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "how" TEXT NOT NULL,
    "bookingId" TEXT,
    "markedByUserId" TEXT,
    "flag" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Visit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Visit_bookingId_key" ON "Visit"("bookingId");

-- CreateIndex
CREATE INDEX "Visit_organizationId_at_idx" ON "Visit"("organizationId", "at");

-- CreateIndex
CREATE INDEX "Visit_contactId_at_idx" ON "Visit"("contactId", "at");

-- AddForeignKey
ALTER TABLE "CheckInSettings" ADD CONSTRAINT "CheckInSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_markedByUserId_fkey" FOREIGN KEY ("markedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- The closed lists and bounds the API writes (check-in/check-in-settings.ts).
ALTER TABLE "CheckInSettings" ADD CONSTRAINT "CheckInSettings_marks_check" CHECK ("marks" IN ('HOUR', 'VISITS', 'ASK'));
ALTER TABLE "CheckInSettings" ADD CONSTRAINT "CheckInSettings_who_check" CHECK ("whoMarks" IN ('STAFF', 'ADMINS', 'SCAN'));
ALTER TABLE "CheckInSettings" ADD CONSTRAINT "CheckInSettings_credits_check" CHECK ("credits" IN ('JOIN', 'NEVER'));
ALTER TABLE "CheckInSettings" ADD CONSTRAINT "CheckInSettings_email_check" CHECK ("memberEmail" IN ('NONE', 'WRONG', 'EVERY'));
ALTER TABLE "CheckInSettings" ADD CONSTRAINT "CheckInSettings_notice_check" CHECK ("ownerNotice" IN ('APP', 'DAILY', 'EACH'));
ALTER TABLE "CheckInSettings" ADD CONSTRAINT "CheckInSettings_ended_check" CHECK ("ended" IN ('FLAG', 'REFUSE'));
ALTER TABLE "CheckInSettings" ADD CONSTRAINT "CheckInSettings_window_check" CHECK ("windowBefore" BETWEEN 15 AND 120 AND "windowAfter" BETWEEN 0 AND 30);
ALTER TABLE "CheckInSettings" ADD CONSTRAINT "CheckInSettings_one_way_check" CHECK ("poster" OR "ownCode" OR "byHand" OR "kiosk");
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_how_check" CHECK ("how" IN ('QR', 'MEMBER_CODE', 'STAFF', 'KIOSK'));
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_flag_check" CHECK ("flag" IS NULL OR "flag" = 'ENDED_MEMBERSHIP');

-- Tenant isolation (the products_v2 pattern).
ALTER TABLE "CheckInSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CheckInSettings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "CheckInSettings"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "Visit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Visit" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "Visit"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));
