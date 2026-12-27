import { createHmac } from "node:crypto";

/**
 * Meta WhatsApp webhook bodies as Meta sends them (webhook reference and
 * the BSUID page, Dec 2026), signed at test time with a test app secret.
 * Numbers are fake (+1 555 01xx), BSUIDs made up.
 */

export const TEST_APP_SECRET = "test-meta-app-secret-0123456789abcdef";

export function signed(
    body: unknown,
    secret = TEST_APP_SECRET,
): { rawBody: Buffer; signature: string } {
    const rawBody = Buffer.from(JSON.stringify(body));
    const signature = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
    return { rawBody, signature };
}

const now = () => String(Math.floor(Date.now() / 1000));

/** One change of a WhatsApp account's webhook. */
export function envelope(
    field: string,
    value: Record<string, unknown>,
    accountId = "waba-test",
) {
    return {
        object: "whatsapp_business_account",
        entry: [{ id: accountId, changes: [{ field, value }] }],
    };
}

/** A `messages` change for a number, with the business's metadata. */
export function messagesChange(
    phoneNumberId: string,
    value: Record<string, unknown>,
    accountId?: string,
) {
    return envelope(
        "messages",
        {
            messaging_product: "whatsapp",
            metadata: {
                display_phone_number: "15550100000",
                phone_number_id: phoneNumberId,
            },
            ...value,
        },
        accountId,
    );
}

/** A customer's text: phone and BSUID unless left out (a username hides the phone). */
export function inboundText(opts: {
    wamid: string;
    body: string;
    waId?: string;
    bsuid?: string;
    name?: string;
    timestamp?: string;
}) {
    return {
        contacts: [
            {
                profile: { name: opts.name ?? "Asha" },
                ...(opts.waId ? { wa_id: opts.waId } : {}),
                ...(opts.bsuid ? { user_id: opts.bsuid } : {}),
            },
        ],
        messages: [
            {
                ...(opts.waId ? { from: opts.waId } : {}),
                ...(opts.bsuid ? { from_user_id: opts.bsuid } : {}),
                id: opts.wamid,
                timestamp: opts.timestamp ?? now(),
                type: "text",
                text: { body: opts.body },
            },
        ],
    };
}

export function statusOf(wamid: string, status: string, code?: number) {
    return {
        statuses: [
            {
                id: wamid,
                status,
                timestamp: now(),
                recipient_id: "15550100001",
                pricing: { billable: true, category: "service" },
                ...(code ? { errors: [{ code, title: "x" }] } : {}),
            },
        ],
    };
}

export function userChangedUserId(previous: string, next: string) {
    return {
        messages: [
            {
                id: `wamid.sys-${previous}-${next}`,
                timestamp: now(),
                type: "system",
                system: {
                    body: `User changed from ${previous} to ${next}`,
                    user_id: next,
                    previous_user_id: previous,
                    type: "user_changed_user_id",
                },
            },
        ],
    };
}

export function userPreference(opts: {
    phoneNumberId: string;
    waId?: string;
    bsuid?: string;
    value: "stop" | "resume";
    timestamp?: number;
}) {
    return {
        messaging_product: "whatsapp",
        metadata: { phone_number_id: opts.phoneNumberId },
        user_preferences: [
            {
                ...(opts.waId ? { wa_id: opts.waId } : {}),
                ...(opts.bsuid ? { user_id: opts.bsuid } : {}),
                detail: "User requested to stop marketing messages",
                category: "marketing_messages",
                value: opts.value,
                timestamp: opts.timestamp ?? Math.floor(Date.now() / 1000),
            },
        ],
    };
}
