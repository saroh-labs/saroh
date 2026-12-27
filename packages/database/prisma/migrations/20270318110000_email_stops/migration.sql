-- A customer stops one kind of switchable email from one business
-- (DEC-305, RFC 8058), and why a suppressed message wasn't sent.
-- Additive only: a new table and a nullable column. The previous API
-- neither reads nor writes them.

-- AlterTable
ALTER TABLE "Message" ADD COLUMN "suppressReason" TEXT;

-- CreateTable
CREATE TABLE "EmailStop" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailStop_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailStop_organizationId_address_kind_key" ON "EmailStop"("organizationId", "address", "kind");

-- CreateIndex
CREATE INDEX "EmailStop_organizationId_kind_idx" ON "EmailStop"("organizationId", "kind");

-- AddForeignKey
ALTER TABLE "EmailStop" ADD CONSTRAINT "EmailStop_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Tenant isolation (the products_v2 pattern).
ALTER TABLE "EmailStop" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailStop" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "EmailStop"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));
