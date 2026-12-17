-- Messages (DEC-306): a business's own WhatsApp (and later Instagram,
-- Messenger, Threads replies and website chat) in one shared inbox.
-- Additive only: new enums and tables. The previous API neither reads nor
-- writes them. WhatsAppRate is platform-wide (no business), so no RLS.

-- CreateEnum
CREATE TYPE "MessageChannelKind" AS ENUM ('WHATSAPP', 'INSTAGRAM', 'MESSENGER', 'THREADS', 'WEBCHAT');

-- CreateEnum
CREATE TYPE "MessageChannelStatus" AS ENUM ('CONNECTED', 'DISCONNECTED', 'ATTENTION');

-- CreateEnum
CREATE TYPE "ConversationStatus" AS ENUM ('OPEN', 'DONE');

-- CreateEnum
CREATE TYPE "ConversationMessageDirection" AS ENUM ('IN', 'OUT', 'NOTE');

-- CreateEnum
CREATE TYPE "ConversationMessageKind" AS ENUM ('TEXT', 'TEMPLATE', 'IMAGE', 'DOCUMENT', 'AUDIO', 'VIDEO', 'STICKER', 'LOCATION', 'INTERACTIVE', 'REACTION', 'SYSTEM', 'UNSUPPORTED');

-- CreateEnum
CREATE TYPE "ConversationMessageStatus" AS ENUM ('RECEIVED', 'QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED');

-- CreateEnum
CREATE TYPE "ConversationMessageSource" AS ENUM ('INBOX', 'NOTICE', 'BROADCAST', 'API', 'APP_ECHO', 'HISTORY', 'AWAY');

-- CreateEnum
CREATE TYPE "BroadcastStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'SENDING', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MessagesAssignMode" AS ENUM ('NONE', 'ROTATION', 'STICKY');

-- CreateTable
CREATE TABLE "MessageChannel" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "kind" "MessageChannelKind" NOT NULL,
    "externalId" TEXT,
    "accountId" TEXT,
    "name" TEXT,
    "address" TEXT,
    "status" "MessageChannelStatus" NOT NULL DEFAULT 'CONNECTED',
    "coexistence" BOOLEAN NOT NULL DEFAULT false,
    "currency" TEXT,
    "health" JSONB,
    "tokenCiphertext" TEXT,
    "tokenIv" TEXT,
    "tokenAuthTag" TEXT,
    "connectedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessageChannel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "externalUserId" TEXT NOT NULL,
    "phone" TEXT,
    "profileName" TEXT,
    "contactId" TEXT,
    "assigneeUserId" TEXT,
    "status" "ConversationStatus" NOT NULL DEFAULT 'OPEN',
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastInboundAt" TIMESTAMP(3),
    "staffReadAt" TIMESTAMP(3),
    "firstUnansweredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConversationMessage" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "direction" "ConversationMessageDirection" NOT NULL,
    "kind" "ConversationMessageKind" NOT NULL,
    "body" TEXT,
    "media" JSONB,
    "templateId" TEXT,
    "variables" JSONB,
    "externalId" TEXT,
    "status" "ConversationMessageStatus" NOT NULL,
    "errorCode" INTEGER,
    "pricingCategory" TEXT,
    "source" "ConversationMessageSource" NOT NULL DEFAULT 'INBOX',
    "authorUserId" TEXT,
    "noticeKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConversationMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppTemplate" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "metaId" TEXT,
    "name" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "quality" TEXT,
    "rejectedReason" TEXT,
    "components" JSONB NOT NULL,
    "libraryName" TEXT,
    "pausedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Broadcast" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "variables" JSONB NOT NULL,
    "audience" JSONB NOT NULL,
    "scheduledAt" TIMESTAMP(3),
    "status" "BroadcastStatus" NOT NULL DEFAULT 'DRAFT',
    "estimate" JSONB,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Broadcast_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BroadcastRecipient" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "broadcastId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "messageId" TEXT,
    "skipReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BroadcastRecipient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuickReply" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "shortcut" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuickReply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessagesSettings" (
    "organizationId" TEXT NOT NULL,
    "assignMode" "MessagesAssignMode" NOT NULL DEFAULT 'NONE',
    "alertAfterMinutes" INTEGER DEFAULT 10,
    "awayOn" BOOLEAN NOT NULL DEFAULT false,
    "awayMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessagesSettings_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "WhatsAppNotice" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "rowKey" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppNotice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessagingWebhookInbox" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessagingWebhookInbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppRate" (
    "id" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "market" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "rateMicros" BIGINT NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppRate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MessageChannel_accountId_idx" ON "MessageChannel"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "MessageChannel_organizationId_kind_key" ON "MessageChannel"("organizationId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "MessageChannel_kind_externalId_key" ON "MessageChannel"("kind", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "MessageChannel_id_organizationId_key" ON "MessageChannel"("id", "organizationId");

-- CreateIndex
CREATE INDEX "Conversation_organizationId_status_lastMessageAt_idx" ON "Conversation"("organizationId", "status", "lastMessageAt");

-- CreateIndex
CREATE INDEX "Conversation_organizationId_contactId_idx" ON "Conversation"("organizationId", "contactId");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_channelId_externalUserId_key" ON "Conversation"("channelId", "externalUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_id_organizationId_key" ON "Conversation"("id", "organizationId");

-- CreateIndex
CREATE INDEX "ConversationMessage_conversationId_createdAt_idx" ON "ConversationMessage"("conversationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ConversationMessage_organizationId_externalId_key" ON "ConversationMessage"("organizationId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "ConversationMessage_organizationId_noticeKey_key" ON "ConversationMessage"("organizationId", "noticeKey");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppTemplate_channelId_name_language_key" ON "WhatsAppTemplate"("channelId", "name", "language");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppTemplate_id_organizationId_key" ON "WhatsAppTemplate"("id", "organizationId");

-- CreateIndex
CREATE INDEX "Broadcast_organizationId_createdAt_idx" ON "Broadcast"("organizationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Broadcast_id_organizationId_key" ON "Broadcast"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "BroadcastRecipient_messageId_key" ON "BroadcastRecipient"("messageId");

-- CreateIndex
CREATE INDEX "BroadcastRecipient_organizationId_contactId_idx" ON "BroadcastRecipient"("organizationId", "contactId");

-- CreateIndex
CREATE UNIQUE INDEX "BroadcastRecipient_broadcastId_contactId_key" ON "BroadcastRecipient"("broadcastId", "contactId");

-- CreateIndex
CREATE UNIQUE INDEX "QuickReply_organizationId_shortcut_key" ON "QuickReply"("organizationId", "shortcut");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppNotice_organizationId_rowKey_key" ON "WhatsAppNotice"("organizationId", "rowKey");

-- CreateIndex
CREATE INDEX "MessagingWebhookInbox_status_createdAt_idx" ON "MessagingWebhookInbox"("status", "createdAt");

-- CreateIndex
CREATE INDEX "MessagingWebhookInbox_createdAt_idx" ON "MessagingWebhookInbox"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppRate_currency_market_category_effectiveFrom_key" ON "WhatsAppRate"("currency", "market", "category", "effectiveFrom");

-- AddForeignKey
ALTER TABLE "MessageChannel" ADD CONSTRAINT "MessageChannel_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_channelId_organizationId_fkey" FOREIGN KEY ("channelId", "organizationId") REFERENCES "MessageChannel"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationMessage" ADD CONSTRAINT "ConversationMessage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationMessage" ADD CONSTRAINT "ConversationMessage_conversationId_organizationId_fkey" FOREIGN KEY ("conversationId", "organizationId") REFERENCES "Conversation"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationMessage" ADD CONSTRAINT "ConversationMessage_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "WhatsAppTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppTemplate" ADD CONSTRAINT "WhatsAppTemplate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppTemplate" ADD CONSTRAINT "WhatsAppTemplate_channelId_organizationId_fkey" FOREIGN KEY ("channelId", "organizationId") REFERENCES "MessageChannel"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Broadcast" ADD CONSTRAINT "Broadcast_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Broadcast" ADD CONSTRAINT "Broadcast_channelId_organizationId_fkey" FOREIGN KEY ("channelId", "organizationId") REFERENCES "MessageChannel"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Broadcast" ADD CONSTRAINT "Broadcast_templateId_organizationId_fkey" FOREIGN KEY ("templateId", "organizationId") REFERENCES "WhatsAppTemplate"("id", "organizationId") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BroadcastRecipient" ADD CONSTRAINT "BroadcastRecipient_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BroadcastRecipient" ADD CONSTRAINT "BroadcastRecipient_broadcastId_organizationId_fkey" FOREIGN KEY ("broadcastId", "organizationId") REFERENCES "Broadcast"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BroadcastRecipient" ADD CONSTRAINT "BroadcastRecipient_contactId_organizationId_fkey" FOREIGN KEY ("contactId", "organizationId") REFERENCES "Contact"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BroadcastRecipient" ADD CONSTRAINT "BroadcastRecipient_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "ConversationMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickReply" ADD CONSTRAINT "QuickReply_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessagesSettings" ADD CONSTRAINT "MessagesSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppNotice" ADD CONSTRAINT "WhatsAppNotice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppNotice" ADD CONSTRAINT "WhatsAppNotice_templateId_organizationId_fkey" FOREIGN KEY ("templateId", "organizationId") REFERENCES "WhatsAppTemplate"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessagingWebhookInbox" ADD CONSTRAINT "MessagingWebhookInbox_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessagingWebhookInbox" ADD CONSTRAINT "MessagingWebhookInbox_channelId_organizationId_fkey" FOREIGN KEY ("channelId", "organizationId") REFERENCES "MessageChannel"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;


-- Tenant isolation (the products_v2 pattern).
ALTER TABLE "MessageChannel" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MessageChannel" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "MessageChannel"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "Conversation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Conversation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "Conversation"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "ConversationMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConversationMessage" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "ConversationMessage"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "WhatsAppTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WhatsAppTemplate" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "WhatsAppTemplate"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "Broadcast" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Broadcast" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "Broadcast"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "BroadcastRecipient" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BroadcastRecipient" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "BroadcastRecipient"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "QuickReply" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "QuickReply" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "QuickReply"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "MessagesSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MessagesSettings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "MessagesSettings"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "WhatsAppNotice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WhatsAppNotice" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "WhatsAppNotice"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

ALTER TABLE "MessagingWebhookInbox" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MessagingWebhookInbox" FORCE ROW LEVEL SECURITY;
CREATE POLICY "org_isolation" ON "MessagingWebhookInbox"
  USING (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true))
  WITH CHECK (NULLIF(current_setting('app.current_organization_id', true), '') IS NULL
         OR "organizationId" = current_setting('app.current_organization_id', true));

