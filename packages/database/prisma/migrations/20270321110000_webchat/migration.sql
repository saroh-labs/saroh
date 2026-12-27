-- Website chat (U12): the chat's settings, and the email a visitor leaves.
ALTER TABLE "MessageChannel" ADD COLUMN "settings" JSONB;
ALTER TABLE "Conversation" ADD COLUMN "email" TEXT;
