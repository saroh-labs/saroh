-- Reminders before bookings (DEC-312, DEC-314). Additive only: one new
-- table and one nullable column. No row reads as the defaults (code,
-- `bookings/reminder-settings.ts`), so nothing is backfilled and the
-- previous API, which neither reads nor writes them, works as before.

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN "comingAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "BookingReminderSettings" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "links" TEXT NOT NULL DEFAULT 'LINK',
    "afterFreeCancel" TEXT NOT NULL DEFAULT 'FREE_UP',
    "showAddress" BOOLEAN NOT NULL DEFAULT true,
    "showCoach" BOOLEAN NOT NULL DEFAULT true,
    "showOwnLine" BOOLEAN NOT NULL DEFAULT true,
    "ownLine" TEXT,
    "stopLink" BOOLEAN NOT NULL DEFAULT true,
    "dayBeforeChannel" TEXT NOT NULL DEFAULT 'BOTH',
    "soonChannel" TEXT NOT NULL DEFAULT 'BOTH',
    "endingChannel" TEXT NOT NULL DEFAULT 'EMAIL',
    "fromHour" INTEGER NOT NULL DEFAULT 7,
    "untilHour" INTEGER NOT NULL DEFAULT 21,
    "dayBeforeClasses" BOOLEAN NOT NULL DEFAULT true,
    "dayBeforeOneToOne" BOOLEAN NOT NULL DEFAULT true,
    "soonClasses" BOOLEAN NOT NULL DEFAULT true,
    "soonOneToOne" BOOLEAN NOT NULL DEFAULT true,
    "updatedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingReminderSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BookingReminderSettings_organizationId_key" ON "BookingReminderSettings"("organizationId");

-- AddForeignKey
ALTER TABLE "BookingReminderSettings" ADD CONSTRAINT "BookingReminderSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The same values the API checks (`reminder-settings.ts`).
ALTER TABLE "BookingReminderSettings" ADD CONSTRAINT "BookingReminderSettings_choices_check"
  CHECK ("links" IN ('LINK', 'CODE')
     AND "afterFreeCancel" IN ('FREE_UP', 'HIDE')
     AND "dayBeforeChannel" IN ('EMAIL', 'WHATSAPP', 'BOTH')
     AND "soonChannel" IN ('EMAIL', 'WHATSAPP', 'BOTH')
     AND "endingChannel" IN ('EMAIL', 'WHATSAPP', 'BOTH'));
ALTER TABLE "BookingReminderSettings" ADD CONSTRAINT "BookingReminderSettings_hours_check"
  CHECK ("fromHour" BETWEEN 0 AND 23 AND "untilHour" BETWEEN 1 AND 24 AND "untilHour" > "fromHour");
ALTER TABLE "BookingReminderSettings" ADD CONSTRAINT "BookingReminderSettings_line_check"
  CHECK ("ownLine" IS NULL OR char_length("ownLine") <= 160);

-- Tenant isolation (the products_v2 pattern).
ALTER TABLE "BookingReminderSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BookingReminderSettings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "BookingReminderSettings"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));
