import { prisma } from "@saroh/database";
import type { EmailDocument } from "@saroh/email-blocks";
import { renderEmail } from "@saroh/email-blocks";

import { decryptSecret } from "../payments/crypto";
import { defaultDocument, lockedProblem } from "./customer-emails/defaults";
import { readStoredDocument } from "./customer-emails/edited-words";
import { emailReason } from "./customer-emails/reasons";
import { businessEmailBrand } from "./email-frame";
import { emailSender } from "./email-sender";
import { DefaultCommsProviderFactory } from "./providers/provider.factory";
import type {
    CommsCredentials,
    CommsProviderFactory,
} from "./providers/provider.port";
import { sendable } from "./providers/provider.port";

export type BusinessCodeOutcome = "sent" | "no-provider" | "failed";

/**
 * A site sign-in code from the business's own email service (ADR-012,
 * DEC-303): once a business has connected one, its codes go from its
 * address, in its frame and its own words (Emails). "no-provider" and "failed" both leave the caller to
 * send it from Saroh's code stream, so a customer can always sign in.
 *
 * Sent straight through the adapter, not the outbox: a code is wanted now.
 * Nothing here logs the address or the code.
 */
export async function sendCodeThroughBusiness(
    organizationId: string,
    to: string,
    details: { code: string; businessName: string; minutes: number },
    factory: CommsProviderFactory = new DefaultCommsProviderFactory(),
): Promise<BusinessCodeOutcome> {
    const row = await prisma.communicationProvider.findUnique({
        where: {
            organizationId_channel: { organizationId, channel: "EMAIL" },
        },
    });
    if (!row || !sendable(row)) return "no-provider";
    try {
        const credentials = JSON.parse(
            decryptSecret({
                ciphertext: row.encryptedCredentials,
                iv: row.credentialsIv,
                authTag: row.credentialsAuthTag,
            }),
        ) as CommsCredentials;
        const [framing, sender, published] = await Promise.all([
            businessEmailBrand(prisma, organizationId),
            emailSender(organizationId),
            publishedCodeWords(organizationId),
        ]);
        const mail = businessCodeEmail(framing, details, published);
        await factory.get("EMAIL", row.provider).send({
            to,
            from: row.fromAddress ?? undefined,
            ...(sender.fromName ? { fromName: sender.fromName } : {}),
            ...(sender.replyTo ? { replyTo: sender.replyTo } : {}),
            subject: mail.subject,
            body: mail.html,
            text: mail.text,
            credentials,
        });
        return "sent";
    } catch {
        return "failed";
    }
}

/**
 * The code email in the business's frame, in its published words when it
 * has some (Emails, U9), else Saroh's. The code comes only from `details`;
 * a stored document that no longer keeps it in its one locked block reads
 * as none.
 */
export function businessCodeEmail(
    framing: Awaited<ReturnType<typeof businessEmailBrand>>,
    details: { code: string; businessName: string; minutes: number },
    published: EmailDocument | null = null,
) {
    const doc =
        published && !lockedProblem("SIGN_IN_CODE", published)
            ? published
            : defaultDocument("SIGN_IN_CODE");
    return renderEmail({
        ...framing,
        reason: emailReason("SIGN_IN_CODE", framing.brand.name) ?? undefined,
        doc,
        details: {
            code: details.code,
            business: details.businessName,
            minutes: String(details.minutes),
        },
    });
}

/** The business's published sign-in code words, or null. */
async function publishedCodeWords(
    organizationId: string,
): Promise<EmailDocument | null> {
    const row = await prisma.emailTemplate.findUnique({
        where: {
            organizationId_kind: { organizationId, kind: "SIGN_IN_CODE" },
        },
        select: { id: true, published: true },
    });
    return row ? readStoredDocument(row.id, row.published) : null;
}
