-- Notices a person closed, kept on their account (DEC-290): additive, null until they close one.
ALTER TABLE "User" ADD COLUMN "noticesClosed" JSONB;
