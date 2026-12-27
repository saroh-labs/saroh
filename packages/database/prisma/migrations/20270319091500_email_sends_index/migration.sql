-- An email's recent sends and when it last went (Emails › Recent sends).
CREATE INDEX "Message_organizationId_template_createdAt_idx" ON "Message"("organizationId", "template", "createdAt");

-- A provider's delivery report finds its send (email-events.ts).
CREATE INDEX "Delivery_organizationId_providerMessageId_idx" ON "Delivery"("organizationId", "providerMessageId");
