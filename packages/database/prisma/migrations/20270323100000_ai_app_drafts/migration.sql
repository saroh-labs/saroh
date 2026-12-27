-- AI apps' confirm cards (DEC-308): a change an AI app asks for over MCP is
-- kept as a draft until the person confirms it, in the same table as Ask
-- AI's. Such a draft has no Ask AI conversation; it names the connection
-- (the OAuth grant or API key id) it was drafted through instead.
-- Additive only: the previous API always sets conversationId and never
-- reads connectionId.
ALTER TABLE "AskAiDraft" ALTER COLUMN "conversationId" DROP NOT NULL;
ALTER TABLE "AskAiDraft" ADD COLUMN "connectionId" TEXT;

CREATE INDEX "AskAiDraft_organizationId_connectionId_createdAt_idx" ON "AskAiDraft"("organizationId", "connectionId", "createdAt");
