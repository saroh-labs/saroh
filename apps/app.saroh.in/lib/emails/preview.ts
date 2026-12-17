import type { EmailBrand, EmailDocument, EmailLook } from "@saroh/email-blocks";
import { renderEmail } from "@saroh/email-blocks";

import type { EmailDetail, EmailMessage } from "./queries";

/** Said for an email whose words can't change yet: it has no words to draw here. */
export const LOOK_ONLY =
    "Words for this email can be changed soon. Its look follows your Look.";

/** The words a message goes out with now: published, else Saroh's default; null when it has none to draw. */
export const sentDocument = (m: EmailMessage): EmailDocument | null =>
    m.published ?? m.default;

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
