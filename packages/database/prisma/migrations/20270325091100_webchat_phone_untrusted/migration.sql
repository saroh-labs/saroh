-- Security review, 24 Dec 2026 (DEC-319): `20270325091000_contact_phone_trusted`
-- trusted the phone of a customer added from a website chat. That number is
-- what the visitor typed, proven by nothing, so a sign-in must not link on it.
-- Kept when an account on the contact proved the number by code. Numbers are
-- compared on their last ten digits, as there. When in doubt, not trusted.
UPDATE "Contact" c
SET "phoneTrusted" = false
WHERE c."phoneTrusted"
  AND c.source = 'messages'
  AND EXISTS (
      SELECT 1
      FROM "Conversation" v
      JOIN "MessageChannel" ch ON ch.id = v."channelId"
      WHERE v."organizationId" = c."organizationId"
        AND ch.kind = 'WEBCHAT'
        AND length(regexp_replace(coalesce(v.phone, ''), '\D', '', 'g')) >= 7
        AND right(regexp_replace(v.phone, '\D', '', 'g'), 10)
          = right(regexp_replace(c.phone, '\D', '', 'g'), 10)
  )
  AND NOT EXISTS (
      SELECT 1 FROM "CustomerAccount" a
      WHERE a."contactId" = c.id
        AND a."phoneVerifiedAt" IS NOT NULL
        AND right(regexp_replace(coalesce(a."phoneE164", ''), '\D', '', 'g'), 10)
          = right(regexp_replace(c.phone, '\D', '', 'g'), 10)
  );
