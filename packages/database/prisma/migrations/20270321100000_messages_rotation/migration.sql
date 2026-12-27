-- Team routing (WA16, U10): who is left out of new chats, and whose turn was last.
ALTER TABLE "MessagesSettings" ADD COLUMN "notInRotation" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "MessagesSettings" ADD COLUMN "lastAssignedUserId" TEXT;
