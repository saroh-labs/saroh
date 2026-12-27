-- What members see in their account on the business's site (DEC-312,
-- DEC-316). Additive only: one new table. No row reads as the Recommended
-- setup (everything on, code: `site-accounts/member-account-settings.ts`),
-- so nothing is backfilled and the previous API works as before.

-- CreateTable
CREATE TABLE "MemberAccountSettings" (
    "organizationId" TEXT NOT NULL,
    "membership" BOOLEAN NOT NULL DEFAULT true,
    "visits" BOOLEAN NOT NULL DEFAULT true,
    "packs" BOOLEAN NOT NULL DEFAULT true,
    "invoices" BOOLEAN NOT NULL DEFAULT true,
    "payOnline" BOOLEAN NOT NULL DEFAULT true,
    "updatedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberAccountSettings_pkey" PRIMARY KEY ("organizationId")
);

-- AddForeignKey
ALTER TABLE "MemberAccountSettings" ADD CONSTRAINT "MemberAccountSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Tenant isolation (the products_v2 pattern).
ALTER TABLE "MemberAccountSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MemberAccountSettings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "MemberAccountSettings"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));
