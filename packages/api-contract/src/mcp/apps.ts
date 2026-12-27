import { z } from "zod";

import { askAiInfoCard } from "../ask-ai";
import {
    askAiConfirmBody,
    askAiDraftCard,
    askAiDraftResult,
} from "../ask-ai-drafts";

/**
 * Saroh's cards in the AI apps (DEC-308), through the open MCP Apps
 * extension (`io.modelcontextprotocol/ui`, spec 2026-01-26): one `ui://`
 * HTML resource draws the same `@saroh/ui/ai-cards` Ask AI draws, from
 * what a tool result carries in `_meta` under {@link MCP_CARD_META}. A host
 * without MCP Apps reads the result's text, which says the same, confirm
 * step included.
 */

/** The one card bundle every card-drawing tool points at. */
export const MCP_CARDS_URI = "ui://saroh/cards.html";
/** The extension's resource type. */
export const MCP_APP_MIME = "text/html;profile=mcp-app";
/** Where a tool result carries its card: the model never reads `_meta`. */
export const MCP_CARD_META = "saroh/card";

/** The tool the card's Confirm calls; only the card may (visibility "app"). */
export const MCP_CONFIRM_TOOL = "confirm_change";

/**
 * A tool result's card: an answer card, a draft waiting for Confirm, or
 * what Confirm answered. `appBase` is the Saroh app's origin for the
 * card's links (its own pages, never another site).
 */
export const mcpCard = z.discriminatedUnion("kind", [
    ...askAiInfoCard.options,
    z.object({ kind: z.literal("draft"), data: askAiDraftCard }),
    z.object({ kind: z.literal("result"), data: askAiDraftResult }),
]);
export type McpCard = z.infer<typeof mcpCard>;

export const mcpCardPayload = z.object({
    card: mcpCard,
    appBase: z.url({ protocol: /^https$/ }),
    /**
     * The only origins a card's picture may come from: Saroh's media, as
     * the bundle's CSP lists them. Any other picture isn't drawn.
     */
    imageOrigins: z.array(z.string()),
});
export type McpCardPayload = z.infer<typeof mcpCardPayload>;

/** {@link MCP_CONFIRM_TOOL}'s input: the draft, and what the card filled in. */
export const confirmChangeTool = {
    input: z.strictObject({
        draft_id: z
            .string()
            .min(1)
            .max(64)
            .describe("The draft_id a write tool's result gave."),
        fields: askAiConfirmBody.shape.fields.describe(
            "Values for the draft's missing fields, by field name, when the person gave them.",
        ),
        confirmed: askAiConfirmBody.shape.confirmed.describe(
            "The draft's Check this ids the person confirmed.",
        ),
    }),
    /** The card (in `_meta`) carries the rest; customers' words stay out of here. */
    output: z.object({
        draft_id: z.string(),
        outcome: askAiDraftResult.shape.outcome,
        words: z.string(),
    }),
};
