import type { EmailBrand, EmailDocument, EmailLook } from "@saroh/email-blocks";
import { renderEmail } from "@saroh/email-blocks";

import type { EmailDetail, EmailMessage } from "./queries";

/** Said under an email whose words can't change yet. */
export const LOOK_ONLY =
    "Its words can be changed soon. Its look follows your Look.";

/** Said for the sign-in code while Saroh sends it (owner, 16 Dec). */
export const SIGN_IN_BY_SAROH =
    "Sent by Saroh with Saroh's words until you connect your email service.";

/** What a look-only message says: why its words can't change. */
export const lookOnlyWords = (messageKey: string): string =>
    messageKey === "SIGN_IN_CODE" ? SIGN_IN_BY_SAROH : LOOK_ONLY;

/**
 * The words a message goes out with now: published, else Saroh's default,
 * else (an email Saroh writes) today's words as sampled; null when none.
 */
export const sentDocument = (m: EmailMessage): EmailDocument | null =>
    m.published ?? m.default ?? m.preview ?? null;

/** Where a preview's "Stop these emails" points: each send signs its own. */
export const SAMPLE_STOP_URL = "https://example.com/stop";

/**
 * The footer a send frames a message with: why they got it, and on a
 * switchable email (DEC-305) its stop link.
 */
export function previewFooter(
    detail: { stopped?: number | null },
    message: { reason?: string | null },
): { reason?: string; stopUrl?: string } {
    return {
        ...(message.reason ? { reason: message.reason } : {}),
        ...(detail.stopped != null ? { stopUrl: SAMPLE_STOP_URL } : {}),
    };
}

/** "3 customers stopped these"; null for an email that is always on. */
export function stoppedLine(stopped: number | null | undefined): string | null {
    if (stopped == null) return null;
    if (stopped === 0) return "No customers have stopped these";
    return `${stopped} ${stopped === 1 ? "customer" : "customers"} stopped these`;
}

/** One message as a customer gets it, in `look`, with its sample details. */
export function previewMessage(
    detail: EmailDetail,
    message: EmailMessage,
    look: EmailLook,
    businessName: string,
): { subject: string; html: string } | null {
    const doc = sentDocument(message);
    if (!doc) return null;
    const brand: EmailBrand = detail.look.brand ?? {
        kind: "business",
        name: businessName,
    };
    const { subject, html } = renderEmail({
        look,
        brand,
        doc,
        details: Object.fromEntries(
            message.details.map((d) => [d.key, d.sample]),
        ),
        ...previewFooter(detail, message),
    });
    return { subject, html };
}

/** A subject's runs as words, details by their label: for "Subject" rows. */
export function subjectWithLabels(
    m: EmailMessage,
): ({ text: string } | { detail: string })[] | null {
    const label = (key: string) =>
        m.details.find((d) => d.key === key)?.label ?? key;
    const doc = sentDocument(m);
    if (!doc) return null;
    return doc.subject.map((r) =>
        "detail" in r ? { detail: label(r.detail) } : { text: r.text },
    );
}

/**
 * The messages a row's action acts on when none is chosen (a list row's
 * ⋯): a test goes for its first editable message; going back to Saroh's
 * wording puts back every message with words of the business's own.
 */
export function rowMessages(
    detail: Pick<EmailDetail, "messages">,
    what: "test" | "reset",
): string[] {
    const editable = detail.messages.filter((m) => m.editable);
    if (what === "test") return editable.slice(0, 1).map((m) => m.key);
    return editable
        .filter((m) => m.published !== null || m.draft !== null)
        .map((m) => m.key);
}
