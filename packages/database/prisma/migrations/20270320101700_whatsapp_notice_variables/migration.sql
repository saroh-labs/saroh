-- Automatic messages (U7): what fills each blank of a notice's WhatsApp template.
ALTER TABLE "WhatsAppNotice" ADD COLUMN "variables" JSONB NOT NULL DEFAULT '{}';
