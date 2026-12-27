import { z } from "zod";

/**
 * An email is a list of blocks (ADR-012). Words are runs: plain text, or a
 * detail (a chip in the editor, the customer's value when sent). Nothing in a
 * block is HTML; the renderer escapes every word.
 */
const DETAIL_KEY = /^[a-zA-Z][a-zA-Z0-9]{0,39}$/;

export const runSchema = z.union([
    z.object({
        text: z.string().max(2000),
        bold: z.boolean().optional(),
        italic: z.boolean().optional(),
        href: z.string().max(500).optional(),
    }),
    z.object({ detail: z.string().regex(DETAIL_KEY) }),
]);
export type Run = z.infer<typeof runSchema>;

/** A paragraph is a list of runs; a text block holds one or more. */
const paragraphs = z.array(z.array(runSchema).max(60)).min(1).max(20);

const id = z.string().min(1).max(40);
/** Locked blocks carry the email's real facts: movable and stylable, never removed. */
const locked = z.boolean().optional();

export const blockSchema = z.discriminatedUnion("type", [
    z.object({
        type: z.literal("heading"),
        id,
        locked,
        runs: z.array(runSchema).min(1).max(30),
    }),
    z.object({
        type: z.literal("text"),
        id,
        locked,
        size: z.enum(["body", "small"]).optional(),
        paragraphs,
    }),
    z.object({
        type: z.literal("button"),
        id,
        locked,
        label: z.string().min(1).max(60),
        /** A detail key (pay link, view link…) or an http(s) URL. */
        href: z.union([
            z.object({ detail: z.string().regex(DETAIL_KEY) }),
            z.object({ url: z.string().max(500) }),
        ]),
    }),
    /** Rows of facts from the email (invoice number, due date, amount). */
    z.object({
        type: z.literal("facts"),
        id,
        locked,
        rows: z
            .array(
                z.object({
                    label: z.string().max(60),
                    detail: z.string().regex(DETAIL_KEY),
                }),
            )
            .max(12),
        total: z
            .object({
                label: z.string().max(60),
                detail: z.string().regex(DETAIL_KEY),
            })
            .optional(),
    }),
    /** A one-time code, shown large and spaced (spacing by letter-spacing, so it copies whole). */
    z.object({
        type: z.literal("code"),
        id,
        locked,
        detail: z.string().regex(DETAIL_KEY),
    }),
    z.object({ type: z.literal("note"), id, locked, paragraphs }),
    z.object({ type: z.literal("divider"), id, locked }),
    z.object({
        type: z.literal("space"),
        id,
        locked,
        size: z.enum(["small", "medium", "large"]),
    }),
    z.object({
        type: z.literal("image"),
        id,
        locked,
        url: z.string().max(500),
        alt: z.string().max(200),
        width: z.number().int().min(40).max(600).optional(),
    }),
    z.object({ type: z.literal("socials"), id, locked }),
    /**
     * HTML Saroh's own code built (today's email bodies while they move into
     * blocks). Never from a business: the API refuses it in a saved document.
     */
    z.object({ type: z.literal("trusted"), id, html: z.string().max(200_000) }),
]);
export type EmailBlock = z.infer<typeof blockSchema>;

export const emailDocumentSchema = z.object({
    subject: z.array(runSchema).min(1).max(30),
    /** The line some inboxes show after the subject. */
    preview: z.array(runSchema).max(30).optional(),
    blocks: z.array(blockSchema).max(60),
});
export type EmailDocument = z.infer<typeof emailDocumentSchema>;

/** A document a business may save: no trusted HTML. */
export function parseBusinessDocument(input: unknown): EmailDocument {
    const doc = emailDocumentSchema.parse(input);
    if (doc.blocks.some((b) => b.type === "trusted")) {
        throw new Error("trusted blocks are Saroh's only");
    }
    return doc;
}
