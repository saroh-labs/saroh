import { prisma } from "@saroh/database";
import type { EmailDocument } from "@saroh/email-blocks";
import { renderEmail } from "@saroh/email-blocks";

import { decryptSecret } from "../payments/crypto";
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
 * address, in its frame. "no-provider" and "failed" both leave the caller to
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
        const [framing, sender] = await Promise.all([
            businessEmailBrand(prisma, organizationId),
            emailSender(organizationId),
        ]);
        const mail = businessCodeEmail(framing, details);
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

/** The code email in the business's frame and words. */
export function businessCodeEmail(
    framing: Awaited<ReturnType<typeof businessEmailBrand>>,
    details: { code: string; businessName: string; minutes: number },
) {
    return renderEmail({
        ...framing,
        reason: emailReason("SIGN_IN_CODE", framing.brand.name) ?? undefined,
        doc: businessCodeDocument(details.businessName, details.minutes),
        details: { code: details.code },
    });
}

/** The code email's words; its code is the `code` detail. */
export function businessCodeDocument(
    name: string,
    minutes: number,
): EmailDocument {
    return {
        subject: [{ text: `Your code for ${name}` }],
        preview: [{ text: `Enter it on ${name}'s website.` }],
        blocks: [
            {
                type: "heading",
                id: "heading",
                runs: [{ text: `Your code for ${name}` }],
            },
            {
                type: "text",
                id: "lead",
                paragraphs: [
                    [
                        {
                            text: `Enter this code on ${name}'s website to confirm it's you.`,
                        },
                    ],
                ],
            },
            { type: "code", id: "code", locked: true, detail: "code" },
            {
                type: "text",
                id: "expiry",
                size: "small",
                paragraphs: [
                    [
                        {
                            text: `This code expires in ${minutes} minutes. If you didn't ask for it, you can ignore this email.`,
                        },
                    ],
                ],
            },
        ],
    };
}
