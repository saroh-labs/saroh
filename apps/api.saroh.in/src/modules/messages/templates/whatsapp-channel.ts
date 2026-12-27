import { ConflictException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import { decryptWithKey } from "../../../common/crypto";
import { channelTokenKey } from "../sealing";

/** A business's connected WhatsApp: its account, number and opened token. */
export interface OpenWhatsApp {
    id: string;
    accountId: string;
    externalId: string | null;
    address: string | null;
    token: string;
}

/** The business's WhatsApp channel when connected, with its token opened; else null. */
export async function connectedWhatsApp(
    organizationId: string,
): Promise<OpenWhatsApp | null> {
    const c = await prisma.messageChannel.findFirst({
        where: {
            organizationId,
            kind: "WHATSAPP",
            status: { not: "DISCONNECTED" },
            accountId: { not: null },
            tokenCiphertext: { not: null },
        },
    });
    if (!c?.accountId || !c.tokenCiphertext || !c.tokenIv || !c.tokenAuthTag) {
        return null;
    }
    return {
        id: c.id,
        accountId: c.accountId,
        externalId: c.externalId,
        address: c.address,
        token: decryptWithKey(
            {
                ciphertext: c.tokenCiphertext,
                iv: c.tokenIv,
                authTag: c.tokenAuthTag,
            },
            channelTokenKey(),
        ),
    };
}

/** As {@link connectedWhatsApp}, refusing with "Connect WhatsApp first" when there is none. */
export async function requireWhatsApp(
    organizationId: string,
): Promise<OpenWhatsApp> {
    const c = await connectedWhatsApp(organizationId);
    if (!c) {
        throw new ConflictException({
            message: "Connect your WhatsApp number first.",
            details: { code: "WHATSAPP_NOT_CONNECTED" },
        });
    }
    return c;
}
