-- Batches, and memberships that include classes (DEC-315). Additive only:
-- new tables and nullable columns the previous API neither reads nor
-- writes. No BatchSettings row is the Recommended setup (DEC-312). Plans are
-- not backfilled: a null classAccess reads as before.

-- AlterTable
ALTER TABLE "SubscriptionPlan" ADD COLUMN "classAccess" TEXT;
ALTER TABLE "AvailabilityRule" ADD COLUMN "batchId" TEXT;
ALTER TABLE "Booking" ADD COLUMN "batchEnrollmentId" TEXT;
ALTER TABLE "ClassWaitlistEntry" ADD COLUMN "batchId" TEXT;

-- CreateTable
CREATE TABLE "BatchSettings" (
    "organizationId" TEXT NOT NULL,
    "placesLeft" TEXT NOT NULL DEFAULT 'ALWAYS',
    "dropInPrice" BOOLEAN NOT NULL DEFAULT true,
    "pickDays" BOOLEAN NOT NULL DEFAULT true,
    "approval" BOOLEAN NOT NULL DEFAULT false,
    "packs" TEXT NOT NULL DEFAULT 'NEXT',
    "singlesFill" BOOLEAN NOT NULL DEFAULT true,
    "skipHours" INTEGER NOT NULL DEFAULT 12,
    "aheadWeeks" INTEGER NOT NULL DEFAULT 2,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BatchSettings_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "ClassBatch" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "staffId" TEXT,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "places" INTEGER NOT NULL,
    "openForSingles" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "stoppedAt" TIMESTAMP(3),
    "placesLeft" TEXT,
    "pickDays" BOOLEAN,
    "approval" BOOLEAN,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BatchEnrollment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "customerAccountId" TEXT,
    "days" INTEGER[],
    "startsOn" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "position" INTEGER,
    "endedAt" TIMESTAMP(3),
    "keepUntil" TIMESTAMP(3),
    "payWith" TEXT NOT NULL,
    "subscriptionId" TEXT,
    "packPurchaseId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BatchEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanClassAccess" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "serviceId" TEXT,
    "batchId" TEXT,

    CONSTRAINT "PlanClassAccess_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AvailabilityRule_batchId_idx" ON "AvailabilityRule"("batchId");
CREATE INDEX "Booking_batchEnrollmentId_idx" ON "Booking"("batchEnrollmentId");
CREATE INDEX "ClassBatch_organizationId_status_idx" ON "ClassBatch"("organizationId", "status");
CREATE INDEX "ClassBatch_serviceId_idx" ON "ClassBatch"("serviceId");
CREATE UNIQUE INDEX "BatchEnrollment_one_live" ON "BatchEnrollment"("batchId", "contactId") WHERE status <> 'ENDED';
CREATE INDEX "BatchEnrollment_organizationId_status_idx" ON "BatchEnrollment"("organizationId", "status");
CREATE INDEX "BatchEnrollment_batchId_status_idx" ON "BatchEnrollment"("batchId", "status");
CREATE INDEX "BatchEnrollment_contactId_idx" ON "BatchEnrollment"("contactId");
CREATE INDEX "PlanClassAccess_planId_idx" ON "PlanClassAccess"("planId");
CREATE INDEX "PlanClassAccess_organizationId_idx" ON "PlanClassAccess"("organizationId");

-- AddForeignKey
ALTER TABLE "AvailabilityRule" ADD CONSTRAINT "AvailabilityRule_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ClassBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_batchEnrollmentId_fkey" FOREIGN KEY ("batchEnrollmentId") REFERENCES "BatchEnrollment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BatchSettings" ADD CONSTRAINT "BatchSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassBatch" ADD CONSTRAINT "ClassBatch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassBatch" ADD CONSTRAINT "ClassBatch_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassBatch" ADD CONSTRAINT "ClassBatch_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "StaffMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BatchEnrollment" ADD CONSTRAINT "BatchEnrollment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BatchEnrollment" ADD CONSTRAINT "BatchEnrollment_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ClassBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BatchEnrollment" ADD CONSTRAINT "BatchEnrollment_contactId_organizationId_fkey" FOREIGN KEY ("contactId", "organizationId") REFERENCES "Contact"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanClassAccess" ADD CONSTRAINT "PlanClassAccess_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanClassAccess" ADD CONSTRAINT "PlanClassAccess_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanClassAccess" ADD CONSTRAINT "PlanClassAccess_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanClassAccess" ADD CONSTRAINT "PlanClassAccess_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ClassBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The closed lists and bounds the API writes (batches/batch-settings.ts).
ALTER TABLE "SubscriptionPlan" ADD CONSTRAINT "SubscriptionPlan_classAccess_check" CHECK ("classAccess" IS NULL OR "classAccess" IN ('NONE', 'ALL', 'CHOSEN'));
ALTER TABLE "BatchSettings" ADD CONSTRAINT "BatchSettings_placesLeft_check" CHECK ("placesLeft" IN ('ALWAYS', 'FEW', 'NEVER'));
ALTER TABLE "BatchSettings" ADD CONSTRAINT "BatchSettings_packs_check" CHECK ("packs" IN ('NEXT', 'SINGLES'));
ALTER TABLE "BatchSettings" ADD CONSTRAINT "BatchSettings_skip_check" CHECK ("skipHours" IN (2, 6, 12, 24));
ALTER TABLE "BatchSettings" ADD CONSTRAINT "BatchSettings_ahead_check" CHECK ("aheadWeeks" IN (2, 4));
ALTER TABLE "ClassBatch" ADD CONSTRAINT "ClassBatch_status_check" CHECK ("status" IN ('ACTIVE', 'STOPPED'));
ALTER TABLE "ClassBatch" ADD CONSTRAINT "ClassBatch_placesLeft_check" CHECK ("placesLeft" IS NULL OR "placesLeft" IN ('ALWAYS', 'FEW', 'NEVER'));
ALTER TABLE "ClassBatch" ADD CONSTRAINT "ClassBatch_minutes_check" CHECK ("startMinute" >= 0 AND "endMinute" <= 1440 AND "startMinute" < "endMinute");
ALTER TABLE "ClassBatch" ADD CONSTRAINT "ClassBatch_places_check" CHECK ("places" >= 1);
ALTER TABLE "BatchEnrollment" ADD CONSTRAINT "BatchEnrollment_status_check" CHECK ("status" IN ('PENDING', 'ACTIVE', 'WAITING', 'ENDED'));
ALTER TABLE "BatchEnrollment" ADD CONSTRAINT "BatchEnrollment_pay_check" CHECK ("payWith" IN ('MEMBERSHIP', 'PACK'));
ALTER TABLE "PlanClassAccess" ADD CONSTRAINT "PlanClassAccess_one_check" CHECK (("serviceId" IS NULL) <> ("batchId" IS NULL));

-- Tenant isolation, one statement per table so the RLS coverage scan reads it.

ALTER TABLE "BatchSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BatchSettings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "BatchSettings"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "ClassBatch" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ClassBatch" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "ClassBatch"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "BatchEnrollment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BatchEnrollment" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "BatchEnrollment"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "PlanClassAccess" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlanClassAccess" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "PlanClassAccess"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));
