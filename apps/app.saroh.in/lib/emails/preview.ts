import type { EmailBrand, EmailDocument, EmailLook } from "@saroh/email-blocks";
import { renderEmail } from "@saroh/email-blocks";

import type { EmailDetail, EmailMessage } from "./queries";

/** The words a message goes out with now: published, else Saroh's default. */
export const sentDocument = (m: EmailMessage): EmailDocument =>
    m.published ?? m.default;

/** One message as a customer gets it, in `look`, with its sample details. */
export function previewMessage(
    detail: EmailDetail,
    message: EmailMessage,
    look: EmailLook,
    businessName: string,
): { subject: string; html: string } {
    const brand: EmailBrand = detail.brand ?? {
        kind: "business",
        name: businessName,
    };
    const { subject, html } = renderEmail({
        look,
        brand,
        doc: sentDocument(message),
        details: Object.fromEntries(
            message.details.map((d) => [d.key, d.sample]),
        ),
    });
    return { subject, html };
}

/** A subject's runs as words, details by their label: for "Subject" rows. */
export function subjectWithLabels(
    m: EmailMessage,
): ({ text: string } | { detail: string })[] {
    const label = (key: string) =>
        m.details.find((d) => d.key === key)?.label ?? key;
    return sentDocument(m).subject.map((r) =>
        "detail" in r ? { detail: label(r.detail) } : { text: r.text },
    );
}
