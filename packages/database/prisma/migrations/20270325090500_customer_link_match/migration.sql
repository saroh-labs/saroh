-- What a link Saroh made matched on (DEC-316): EMAIL or PHONE; null for a
-- new contact or a staff pick.
CREATE TYPE "CustomerLinkMatch" AS ENUM ('EMAIL', 'PHONE');

ALTER TABLE "CustomerIdentityLink" ADD COLUMN "matchedOn" "CustomerLinkMatch";
