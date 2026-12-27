-- Security review, 23 Dec 2026 (DEC-319).
--
-- 1. `Contact.phoneTrusted`: whether the contact's phone may link a site
--    sign-in that proves the same number. A phone a visitor only typed (a
--    guest booking, a checkout, a form, their own account's details) is
--    proven by nothing, so a sign-in never links on it.
ALTER TABLE "Contact" ADD COLUMN "phoneTrusted" BOOLEAN NOT NULL DEFAULT false;

-- The phones already kept: trusted when an account on the contact proved the
-- number by code; otherwise only when nothing says a visitor typed it. When
-- in doubt, not trusted (the member signs in and staff merge the pair).
-- Numbers are compared on their last ten digits.
UPDATE "Contact" c
SET "phoneTrusted" = true
FROM (
    SELECT id, right(regexp_replace(phone, '\D', '', 'g'), 10) AS d
    FROM "Contact"
    WHERE length(regexp_replace(coalesce(phone, ''), '\D', '', 'g')) >= 7
) p
WHERE p.id = c.id
  AND (
    EXISTS (
        SELECT 1 FROM "CustomerAccount" a
        WHERE a."contactId" = c.id
          AND a."phoneVerifiedAt" IS NOT NULL
          AND right(regexp_replace(coalesce(a."phoneE164", ''), '\D', '', 'g'), 10) = p.d
    )
    OR (
        -- Someone who signs in can type any phone into their own details.
        NOT EXISTS (
            SELECT 1 FROM "CustomerAccount" a WHERE a."contactId" = c.id
        )
        -- Made by a visitor, with what they typed.
        AND coalesce(c.source, '') NOT LIKE 'enquiry:%'
        AND coalesce(c.source, '') NOT LIKE 'booking:%'
        AND coalesce(c.source, '') NOT IN ('site-account', 'storefront-api')
        -- A booking nobody on the team made, with this phone.
        AND NOT EXISTS (
            SELECT 1 FROM "Booking" b
            WHERE b."contactId" = c.id
              AND right(regexp_replace(coalesce(b."bookerPhone", ''), '\D', '', 'g'), 10) = p.d
              AND NOT EXISTS (
                  SELECT 1 FROM "BookingEvent" e
                  WHERE e."bookingId" = b.id
                    AND e.type = 'BOOKED'
                    AND e."actorUserId" IS NOT NULL
              )
        )
        -- An order placed online by a store customer linked to them, with
        -- this phone as the customer's or the delivery's.
        AND NOT EXISTS (
            SELECT 1
            FROM "CustomerIdentityLink" l
            JOIN "Customer" cu ON cu.id = l."customerId"
            JOIN "Order" o ON o."customerId" = cu.id
            WHERE l."contactId" = c.id
              AND o."placedOnline"
              AND p.d IN (
                  right(regexp_replace(coalesce(cu.phone, ''), '\D', '', 'g'), 10),
                  right(regexp_replace(coalesce(o."deliveryPhone", ''), '\D', '', 'g'), 10)
              )
        )
        -- A form on the site that carried this number.
        AND NOT EXISTS (
            SELECT 1 FROM "Submission" s
            WHERE s."contactId" = c.id
              AND regexp_replace(s.data::text, '\D', '', 'g') LIKE '%' || p.d || '%'
        )
    )
  );

-- 2. A phone proof joins a phone to an email's account once.
ALTER TABLE "PhoneVerification" ADD COLUMN "proofUsedAt" TIMESTAMP(3);

-- 3. A class's discipline is as short in the database as the form keeps it
--    (DEC-318). Longer ones, if any slipped in, are cut to fit first.
UPDATE "Service" SET "category" = left("category", 40)
WHERE char_length("category") > 40;
ALTER TABLE "Service" ADD CONSTRAINT "Service_category_check"
    CHECK ("category" IS NULL OR char_length("category") <= 40);
