import { Logger } from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import type { EmailDocument } from "@saroh/email-blocks";
import { parseBusinessDocument, renderBlocks } from "@saroh/email-blocks";

import { businessEmailBrand } from "../email-frame";
import type { RenderedMessage } from "../transactional";
import type { EditableMessage } from "./defaults";
import { lockedProblem } from "./defaults";

const logger = new Logger("CustomerEmails");
/** Rows already logged as broken in this process: said once, not per send. */
const loggedBroken = new Set<string>();

/**
 * A stored document, checked as a business's document on every read. A row
 * that no longer parses (the block contract moved on, or it was written by
 * hand) reads as none, and Saroh's words go; logged once per row.
 */
export function readStoredDocument(
    rowId: string,
    json: unknown,
): EmailDocument | null {
    if (json === null || json === undefined) return null;
    try {
        return parseBusinessDocument(json);
    } catch {
        if (!loggedBroken.has(rowId)) {
            loggedBroken.add(rowId);
            logger.warn(
                `customer-emails: stored email ${rowId} doesn't parse; Saroh's words go instead.`,
            );
        }
        return null;
    }
}

type Db = Pick<
    Prisma.TransactionClient,
    "emailTemplate" | "organization" | "businessProfile" | "site" | "emailLook"
>;

/**
 * The business's published words for `message`, with these details: the
 * subject, and the blocks alone as the body (the send job frames it, as it
 * frames every template's body). Null when nothing is published, or the row
 * is broken: the caller's own words go, unchanged.
 */
export async function editedWords(
    db: Db,
    organizationId: string,
    message: EditableMessage,
    details: Readonly<Record<string, string>>,
): Promise<RenderedMessage | null> {
    const row = await db.emailTemplate.findUnique({
        where: { organizationId_kind: { organizationId, kind: message } },
        select: { id: true, published: true },
    });
    const doc = row ? readStoredDocument(row.id, row.published) : null;
    if (!doc) return null;
    // The save rules again at send: a row published before a rule changed,
    // or written by hand, never drops a locked link or carries a fill-in.
    if (JSON.stringify(doc).includes("{{") || lockedProblem(message, doc)) {
        return null;
    }
    const framing = await businessEmailBrand(db, organizationId);
    const out = renderBlocks({ ...framing, doc, details });
    return out.subject ? { subject: out.subject, body: out.html } : null;
}
