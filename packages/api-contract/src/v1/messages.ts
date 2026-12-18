import { z } from "zod";

import { id, openEnum } from "../common";
import { defineRoute } from "../openapi";
import { idParam, text, timestamp } from "./shared";

/**
 * WhatsApp messages on `/v1` (DEC-306, U11): send one from the business's
 * own connected number, and read how it went. An approved template goes to
 * a customer who said yes to WhatsApp; free text goes only inside the 24
 * hours after the person last wrote. Every message shows in the business's
 * Messages inbox like any other.
 */

export const MESSAGE_CHANNELS = ["whatsapp"] as const;
export const MESSAGE_DIRECTIONS = ["in", "out"] as const;
export const MESSAGE_STATUSES = [
    "received",
    "queued",
    "sent",
    "delivered",
    "read",
    "failed",
] as const;
export const MESSAGE_KINDS = [
    "text",
    "template",
    "image",
    "document",
    "audio",
    "video",
    "sticker",
    "location",
    "interactive",
    "reaction",
    "system",
    "unsupported",
] as const;

/** A WhatsApp number in E.164: a plus, the country code, then the number. */
export const E164 = /^\+[1-9]\d{7,14}$/;

export const messageView = z
    .object({
        id,
        channel: openEnum(MESSAGE_CHANNELS, "Where it was sent or received"),
        direction: openEnum(
            MESSAGE_DIRECTIONS,
            "in: the customer wrote; out: the business sent it",
        ),
        kind: openEnum(MESSAGE_KINDS, "What it holds"),
        status: openEnum(
            MESSAGE_STATUSES,
            "received for one that came in; queued, sent, delivered, read or failed for one sent. It only moves forward",
        ),
        /** The customer it is linked to; null for someone not linked to one. */
        customerId: id.nullable(),
        /** The person's WhatsApp number in E.164, when WhatsApp shared it. */
        phone: z.string().nullable(),
        /** Its words: the text, or a picture's caption. Null for a template. */
        text: z.string().nullable(),
        template: z
            .object({ name: z.string(), language: z.string() })
            .nullable(),
        /** Meta's numeric error code when it failed; never its words. */
        errorCode: z.number().int().nullable(),
        createdAt: timestamp,
    })
    .describe("Message");
export type MessageView = z.infer<typeof messageView>;

/** A template blank's name, as written in the template; `header.` for one in its header. */
const blankName = z
    .string()
    .regex(/^(header\.)?[A-Za-z0-9_]{1,64}$/, "Not a template blank");

export const sendMessageBody = z
    .strictObject({
        channel: z.enum(MESSAGE_CHANNELS).optional(),
        /** An existing customer; or `phone`. */
        customerId: id.optional(),
        phone: z
            .string()
            .regex(E164, "Must be a number in E.164, like +14155550100")
            .optional(),
        /** An approved template, its blanks filled: `{ "1": "Asha" }` or `{ "first_name": "Asha" }`. */
        template: z
            .strictObject({
                name: text(512),
                /** Needed only when the template is approved in more than one language. */
                language: text(16).optional(),
                variables: z.record(blankName, text(1000)).optional(),
            })
            .optional(),
        /** Free text: only inside the 24 hours after the person last wrote. */
        text: text(4096).optional(),
    })
    .refine(
        (b) => (b.customerId === undefined) !== (b.phone === undefined),
        "Name who it goes to: customerId, or phone",
    )
    .refine(
        (b) => (b.template === undefined) !== (b.text === undefined),
        "Send a template, or text",
    );
export type SendMessageBody = z.infer<typeof sendMessageBody>;

export const v1SendMessage = defineRoute({
    method: "post",
    path: "/messages",
    surface: "v1",
    tag: "Messages",
    summary: "Send a WhatsApp message",
    request: { body: sendMessageBody },
    responses: { 201: messageView },
    capability: "message:write",
});

export const v1GetMessage = defineRoute({
    method: "get",
    path: "/messages/:messageId",
    surface: "v1",
    tag: "Messages",
    summary: "Get a message and how it went",
    request: { params: idParam("messageId") },
    responses: { 200: messageView },
    capability: "message:read",
});
