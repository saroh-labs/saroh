import { createHmac, timingSafeEqual } from "node:crypto";

import { prisma } from "@saroh/database";

import { siteCodeSecret } from "./site-secrets";

/**
 * A short-lived proof that a visitor just verified a phone by WhatsApp code
 * on this business's site (DEC-196), for a phone no account holds yet. The
 * site hands it back with the email code that follows, and the phone joins
 * that email's account. Bound to the business, so it means nothing on
 * another business's site. Form: `<phoneE164>.<until ms>.<hmac>`.
 *
 * It works once ({@link usePhoneProof}): a proof read off the wire or out
 * of a log can't join the phone to a second email.
 */
export const PHONE_PROOF_TTL_MS = 30 * 60_000;

function sign(organizationId: string, phoneE164: string, until: string) {
    return createHmac("sha256", siteCodeSecret())
        .update(["phone-proof", organizationId, phoneE164, until].join("\n"))
        .digest("hex");
}

export function phoneProofFor(
    organizationId: string,
    phoneE164: string,
    now: Date,
): string {
    const until = String(now.getTime() + PHONE_PROOF_TTL_MS);
    return `${phoneE164}.${until}.${sign(organizationId, phoneE164, until)}`;
}

/** The phone a proof names, or null when it is forged, foreign or stale. */
export function readPhoneProof(
    organizationId: string,
    proof: string,
    now: Date,
): string | null {
    const [phone, until, sig] = proof.split(".");
    if (!phone || !until || !sig || !/^\+\d{8,15}$/.test(phone)) return null;
    if (!(Number(until) > now.getTime())) return null;
    const want = Buffer.from(sign(organizationId, phone, until), "hex");
    const got = Buffer.from(sig, "hex");
    return want.length === got.length && timingSafeEqual(want, got)
        ? phone
        : null;
}

/**
 * Spend the proof for `phoneE164`: the verification it was made from is
 * marked used, and a second call finds none. False when it was already
 * spent. Call inside the business's context, after {@link readPhoneProof}.
 */
export async function usePhoneProof(
    organizationId: string,
    phoneE164: string,
    now: Date,
): Promise<boolean> {
    const { count } = await prisma.phoneVerification.updateMany({
        where: {
            organizationId,
            module: "ACCOUNT",
            phoneE164,
            status: "VERIFIED",
            proofUsedAt: null,
            verifiedAt: { gte: new Date(now.getTime() - PHONE_PROOF_TTL_MS) },
        },
        data: { proofUsedAt: now },
    });
    return count > 0;
}
