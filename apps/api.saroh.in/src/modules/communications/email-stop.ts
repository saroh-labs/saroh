import { createHmac, timingSafeEqual } from "node:crypto";

import type { Prisma } from "@saroh/database";

import { declaredNodeEnv, env } from "../../env";
import { rendererBase } from "../sites/site-origin";
import { EMAIL_GROUPS } from "./customer-emails/kinds";
import type { StopKind } from "./notice-settings";
import { isStopKind } from "./notice-settings";

// Kept in `notice-settings.ts`, a leaf, so a notice's definition can name
// its stop without importing this file's readers.
export { isStopKind, STOP_ONLY_KINDS } from "./notice-settings";
export type { StopKind } from "./notice-settings";

/**
 * A customer stops one kind of switchable email from one business (DEC-305,
 * RFC 8058). Always-on emails (sign-in codes, booking confirmations, order
 * steps, invoices) have no stop: they are what the customer asked for.
 *
 * The link carries a token, `<org>.<message>.<kind>.<sig>`: the message it
 * came in, so the address is never in the URL, signed with HMAC-SHA256
 * under `EMAIL_STOP_SECRET`. It never expires, and without the secret it
 * can't be made or changed (another business, another kind, another
 * message), so it can't be guessed either.
 */

/** Why a Message was not sent: the customer stopped this kind. */
export const STOPPED = "STOPPED";

const DEV_STOP_SECRET =
    "saroh-dev-insecure-email-stop-secret-not-for-production";
const ID = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * Every key a stop link may be signed with, the signing one first:
 * `EMAIL_STOP_SECRET`, then one derived from `BETTER_AUTH_SECRET` (private on
 * every server, so a link can't be forged where the first isn't set, and
 * links made before it was set keep working). The public dev key stands in
 * only under tests, never on a running server, development mode included.
 */
export function emailStopSecrets(): string[] {
    const keys: string[] = [];
    if (env.EMAIL_STOP_SECRET) keys.push(env.EMAIL_STOP_SECRET);
    if (env.BETTER_AUTH_SECRET) {
        keys.push(
            createHmac("sha256", env.BETTER_AUTH_SECRET)
                .update("saroh:email-stop-key:v1")
                .digest("hex"),
        );
    }
    if (keys.length === 0 && declaredNodeEnv === "test") {
        keys.push(DEV_STOP_SECRET);
    }
    return keys;
}

/** The key new links are signed with; null when there is none. */
export function emailStopSecret(): string | null {
    return emailStopSecrets()[0] ?? null;
}

/**
 * The switch a message sits behind, when it sits behind one only: a
 * template listed only in switched rows (`kinds.ts`). A template that is
 * also always on (an invoice, a reminder) is switchable only when its
 * sender says so (`explicit`: a renewal invoice, an overdue reminder).
 */
export function stopKindOf(
    template: string,
    explicit?: StopKind | null,
): StopKind | null {
    if (explicit) return explicit;
    let kind: StopKind | null = null;
    for (const g of EMAIL_GROUPS) {
        for (const row of g.rows) {
            if (!row.messages.some((m) => m.key === template)) continue;
            if (!row.switch) return null;
            kind = row.switch;
        }
    }
    return kind;
}

function sign(secret: string, body: string): string {
    return createHmac("sha256", secret)
        .update(`email-stop:${body}`)
        .digest("base64url");
}

export function stopToken(
    secret: string,
    p: { organizationId: string; messageId: string; kind: StopKind },
): string {
    const body = `${p.organizationId}.${p.messageId}.${p.kind}`;
    return `${body}.${sign(secret, body)}`;
}

/** The token's parts when its signature holds; null for anything else. */
export function readStopToken(
    secret: string,
    token: string,
): { organizationId: string; messageId: string; kind: StopKind } | null {
    if (token.length > 300) return null;
    const parts = token.split(".");
    if (parts.length !== 4) return null;
    const [organizationId = "", messageId = "", kind = "", sig = ""] = parts;
    if (!ID.test(organizationId) || !ID.test(messageId)) return null;
    if (!isStopKind(kind)) return null;
    const want = Buffer.from(
        sign(secret, `${organizationId}.${messageId}.${kind}`),
    );
    const got = Buffer.from(sig);
    if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
    return { organizationId, messageId, kind };
}

/**
 * Where a switchable email's stop goes: the page (the footer link, on the
 * renderer's own address in the business's theme, like a review link), and
 * the API's one-click address for `List-Unsubscribe` (null with no
 * `API_PUBLIC_URL`: then the footer link alone).
 */
export function stopLinks(token: string): {
    page: string;
    oneClick: string | null;
} {
    const api = env.API_PUBLIC_URL?.replace(/\/$/, "");
    return {
        page: `${rendererBase()}/stop/${token}`,
        oneClick: api ? `${api}/public/email-stops/${token}` : null,
    };
}

/** RFC 2369 + RFC 8058 headers for a switchable email. */
export function stopHeaders(links: {
    page: string;
    oneClick: string | null;
}): Record<string, string> {
    return links.oneClick
        ? {
              "List-Unsubscribe": `<${links.oneClick}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          }
        : {};
}

/** The stored address: trimmed and lower-cased, one row per mailbox. */
export function stopAddress(address: string): string {
    return address.trim().toLowerCase();
}

/** What a removed customer's stop is kept under, instead of the address. */
const REMOVED_STOP = "removed:";

export function isRemovedStop(address: string): boolean {
    return address.startsWith(REMOVED_STOP);
}

function removedStop(
    key: string,
    organizationId: string,
    address: string,
): string {
    const mac = createHmac("sha256", key)
        .update(`email-stop-removed:${organizationId}:${stopAddress(address)}`)
        .digest("hex");
    return `${REMOVED_STOP}${mac}`;
}

/** Every way this address may be stored: as it is, or scrambled. */
export function stopAddresses(
    organizationId: string,
    address: string,
): string[] {
    return [
        stopAddress(address),
        ...emailStopSecrets().map((key) =>
            removedStop(key, organizationId, address),
        ),
    ];
}

/**
 * A customer's details are removed: their stops stay, so nothing they
 * stopped starts again, but the address is kept only scrambled under the
 * server's own key (owner, 27 Dec 2026). It can be matched, never read.
 */
export async function scrambleStopsInTx(
    tx: Pick<Prisma.TransactionClient, "emailStop">,
    organizationId: string,
    addresses: readonly string[],
): Promise<void> {
    const plain = [...new Set(addresses.map(stopAddress))].filter(Boolean);
    const rows = await tx.emailStop.findMany({
        where: { organizationId, address: { in: plain } },
        select: { address: true, kind: true, createdAt: true },
    });
    if (rows.length === 0) return;
    const key = emailStopSecret();
    if (!key) throw new Error("No key to scramble a stopped address with");
    await tx.emailStop.createMany({
        data: rows.map((r) => ({
            organizationId,
            address: removedStop(key, organizationId, r.address),
            kind: r.kind,
            createdAt: r.createdAt,
        })),
        skipDuplicates: true,
    });
    await tx.emailStop.deleteMany({
        where: { organizationId, address: { in: plain } },
    });
}

/** Whether this address stopped this kind from this business. */
export async function stopped(
    db: Pick<Prisma.TransactionClient, "emailStop">,
    organizationId: string,
    address: string,
    kind: StopKind,
): Promise<boolean> {
    const row = await db.emailStop.findFirst({
        where: {
            organizationId,
            address: { in: stopAddresses(organizationId, address) },
            kind,
        },
        select: { id: true },
    });
    return row !== null;
}
