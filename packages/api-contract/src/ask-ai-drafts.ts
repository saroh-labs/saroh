import { z } from "zod";

/**
 * Ask AI's drafts (DEC-220, plan 2026-11-13-001 U5): a change Ask AI
 * drafted for the person to confirm, and what Confirm, Undo and Draft
 * again answer. Workspace routes under
 * `organizations/:organizationId/ask-ai/drafts/:draftId`, not public, so
 * not in the OpenAPI documents. The draft is kept by the API; these routes
 * take only its id (and, for Confirm, the fields the person filled in).
 */

/** What a draft changes. */
export const askAiDraftKind = z.enum([
    "product",
    "service",
    "hours",
    "booking",
    "order",
    "customer",
    "blog_post",
    "section",
    "image",
    // The board actions (DEC-308): payment reminders, a team invitation,
    // a customer added to a membership plan, a team member's time off.
    "reminder",
    "invitation",
    "membership",
    "time_off",
    // A website change from an AI app (DEC-308, amended 20 Dec).
    "website",
]);
export type AskAiDraftKind = z.infer<typeof askAiDraftKind>;

/** Why Saroh won't save a draft, worded on the card. */
export const askAiDraftRefusal = z.enum([
    "plan-limit",
    "duplicate",
    "missing",
    "changed",
    "other",
]);
export type AskAiDraftRefusal = z.infer<typeof askAiDraftRefusal>;

/**
 * One field the draft sets: its value now (null for a new record) and
 * after. Values are what the tool takes (a price in the main unit, hours
 * as a list); names and words in them may be customers', shown as text.
 */
export const askAiDraftField = z.object({
    field: z.string(),
    label: z.string(),
    old: z.unknown(),
    new: z.unknown(),
    /** Said on the card but not done by Confirm, so never counted in it. */
    skipped: z.boolean().optional(),
});
export type AskAiDraftField = z.infer<typeof askAiDraftField>;

/**
 * What a draft's write did, kept with it and drawn from it (DEC-308
 * draft states): the write's own words ("Sent 3. 2 were reminded
 * lately."), its counts, and the values the person needs (a pay link to
 * share, whether the invitation's email went). For a failed one, why,
 * and whether Confirm may try again (only when nothing was written).
 */
export const askAiDraftOutcome = z.object({
    words: z.string(),
    sent: z.number().int().nullable(),
    skipped: z.number().int().nullable(),
    values: z.array(
        z.object({
            label: z.string(),
            value: z.string(),
            /** link: an https URL to open, copy or share. */
            kind: z.enum(["link", "text"]),
        }),
    ),
    canRetry: z.boolean(),
});
export type AskAiDraftOutcome = z.infer<typeof askAiDraftOutcome>;

/**
 * The card: every field that will change, old → new. A field not here is
 * never saved. Its `status` is the draft's stored state: drafted (waiting
 * for Confirm), saving (one Confirm took it; the write is running),
 * confirmed (done), failed, expired, refused, undone, handed_off.
 */
export const askAiDraftCard = z.object({
    draftId: z.string(),
    tool: z.string(),
    kind: askAiDraftKind,
    action: z.enum(["create", "edit"]),
    /** handed_off: a blog post opened in the editor unsaved (owner, 14 Nov). */
    status: z.enum([
        "drafted",
        "saving",
        "confirmed",
        "failed",
        "undone",
        "expired",
        "refused",
        "handed_off",
    ]),
    /** The record an edit changes, or the one a confirmed create made. */
    targetId: z.string().nullable(),
    targetName: z.string(),
    fields: z.array(askAiDraftField),
    /** Fields the person fills in on the card before Confirm. */
    missing: z.array(z.object({ field: z.string(), label: z.string() })),
    refusal: z
        .object({
            reason: askAiDraftRefusal,
            words: z.string(),
            /** For a duplicate: the one the business has, to open. */
            existingId: z.string().nullable(),
        })
        .nullable(),
    /** Said beside Confirm, like "The customer is told." */
    note: z.string().nullable(),
    /** No Confirm or Undo after this (the end of the business's day). */
    expiresAt: z.string(),
    /**
     * Check this (RULES §5, U43): facts in the new words the owner never
     * gave (a price, an offer, a time, "free", a phone number, a number
     * or claim). The server won't save until each is confirmed.
     */
    checks: z
        .array(
            z.object({
                id: z.string(),
                field: z.string(),
                words: z.string(),
                why: z.string(),
            }),
        )
        .optional(),
    /** What the suggestion is based on: "This section's words now". */
    basedOn: z.string().nullable().optional(),
    /** Confirmed or failed: what the write did (absent on older drafts). */
    outcome: askAiDraftOutcome.nullable().optional(),
    /**
     * Finished in the Saroh app, not on the card (owner, 22 Dec): an AI
     * app's team invite. The app path to open (`/settings/people?invite=…`);
     * the card links there and has no Confirm.
     */
    finishIn: z.string().nullable().optional(),
    /** Read back once confirmed: whether Undo still works on it. */
    canUndo: z.boolean().optional(),
});
export type AskAiDraftCard = z.infer<typeof askAiDraftCard>;

/**
 * Confirm's only body: values for the card's `missing` fields. Anything
 * else a client sends is ignored, never saved.
 */
export const askAiConfirmBody = z.object({
    fields: z.record(z.string(), z.unknown()).optional(),
    /** The card's Check this ids the person confirmed. */
    confirmed: z.array(z.string().max(64)).max(100).optional(),
});
export type AskAiConfirmBody = z.infer<typeof askAiConfirmBody>;

/**
 * What Confirm, Undo and Draft again answer: done (an edit, with Undo),
 * added (a create, with what to open), undone, drafted (a new card),
 * refused (the card says why), saving (another Confirm is running it) or
 * failed (the write threw; the card's outcome says why and whether to try
 * again). A second Confirm answers the stored outcome; it never runs again.
 */
export const askAiDraftResult = z.object({
    outcome: z.enum([
        "done",
        "added",
        "undone",
        "drafted",
        "refused",
        "saving",
        "failed",
    ]),
    card: askAiDraftCard,
    /** One or two sentences for the person. */
    words: z.string(),
    canUndo: z.boolean(),
    /** A create's new record. */
    open: z.object({ kind: askAiDraftKind, id: z.string() }).nullable(),
});
export type AskAiDraftResult = z.infer<typeof askAiDraftResult>;

/**
 * Open in editor (owner, 14 Nov): a blog draft handed to the post editor
 * unsaved. `POST …/drafts/:draftId/hand-off` marks it so Save as draft
 * isn't offered again and answers the website to open; `GET
 * …/drafts/:draftId/content` answers what the editor starts from.
 */
export const askAiHandOff = z.object({
    siteId: z.string(),
    card: askAiDraftCard,
});
export type AskAiHandOff = z.infer<typeof askAiHandOff>;

/**
 * An AI app's team invite as Team's invite sheet starts from it (owner,
 * 22 Dec): `GET …/drafts/:draftId/invite`. Only the person's own, waiting
 * draft in the business they have open, while they are Owner or Admin.
 */
export const askAiAppInvite = z.object({
    email: z.string(),
    role: z.string(),
    /** The AI app's name, when Saroh knows it. */
    appName: z.string().nullable(),
});
export type AskAiAppInvite = z.infer<typeof askAiAppInvite>;

/** `POST …/drafts/:draftId/invite-sent`: the invite Send invite made, to close the draft. */
export const askAiInviteSentBody = z.strictObject({
    invitationId: z.string().min(1).max(64),
});
export type AskAiInviteSentBody = z.infer<typeof askAiInviteSentBody>;

/** A blog draft as the editor starts it: the body is the editor's HTML. */
export const askAiDraftContent = z.object({
    siteId: z.string(),
    title: z.string(),
    body: z.string(),
    excerpt: z.string().nullable(),
});
export type AskAiDraftContent = z.infer<typeof askAiDraftContent>;
