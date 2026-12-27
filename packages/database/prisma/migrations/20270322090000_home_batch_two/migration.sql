-- Home's second batch (DEC-307): a service can approve each booking, and
-- Home keeps who snoozed which row and which actions were done today.
-- Additive only: a column with a default and two new tables. The previous
-- API neither reads nor writes them. Booking.status gains the value
-- REQUESTED, a text column with no CHECK, so nothing changes for it here.
-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "approveEachBooking" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "HomeSnooze" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "needId" TEXT NOT NULL,
    "until" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HomeSnooze_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HomeDone" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "needId" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HomeDone_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HomeSnooze_organizationId_userId_until_idx" ON "HomeSnooze"("organizationId", "userId", "until");

-- CreateIndex
CREATE UNIQUE INDEX "HomeSnooze_organizationId_userId_needId_key" ON "HomeSnooze"("organizationId", "userId", "needId");

-- CreateIndex
CREATE INDEX "HomeDone_organizationId_userId_day_idx" ON "HomeDone"("organizationId", "userId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "HomeDone_organizationId_userId_needId_action_day_key" ON "HomeDone"("organizationId", "userId", "needId", "action", "day");

-- AddForeignKey
ALTER TABLE "HomeSnooze" ADD CONSTRAINT "HomeSnooze_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeSnooze" ADD CONSTRAINT "HomeSnooze_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeDone" ADD CONSTRAINT "HomeDone_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeDone" ADD CONSTRAINT "HomeDone_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Tenant isolation (the products_v2 pattern).
ALTER TABLE "HomeSnooze" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HomeSnooze" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "HomeSnooze"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

-- Tenant isolation (the products_v2 pattern).
ALTER TABLE "HomeDone" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HomeDone" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "HomeDone"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));
