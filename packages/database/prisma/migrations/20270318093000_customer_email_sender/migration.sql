-- Who a business's customer emails say they are from (ADR-012, DEC-303):
-- a display name and a reply-to address. Additive only: one new table. The
-- defaults (the business's name, its contact email) are code
-- (`communications/email-sender.ts`) and a row is written only once a
-- business chooses, so nothing is backfilled and the previous API, which
-- neither reads nor writes it, sends as before.

-- CreateTable
CREATE TABLE "CustomerEmailSender" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "fromName" TEXT,
    "replyTo" TEXT,
    "updatedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerEmailSender_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CustomerEmailSender_organizationId_key" ON "CustomerEmailSender"("organizationId");

-- AddForeignKey
ALTER TABLE "CustomerEmailSender" ADD CONSTRAINT "CustomerEmailSender_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Tenant isolation (the products_v2 pattern).
ALTER TABLE "CustomerEmailSender" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomerEmailSender" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "CustomerEmailSender"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));
