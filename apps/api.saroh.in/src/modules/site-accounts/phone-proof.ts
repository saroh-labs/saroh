import { createHmac, timingSafeEqual } from "node:crypto";

import { prisma } from "@saroh/database";

import { siteCodeSecret } from "./site-secrets";

/**
 * A short-lived proof that a visitor just verified a phone by WhatsApp code
 * on this business's site (DEC-196), for a phone no account holds yet. The
 * site hands it back with the email code that follows, and the phone joins
 * that email's account. Bound to the business, so it means nothing on
 * another business's site. Form:
 * `<phoneE164>.<until ms>.<verification id>.<hmac>`.
 *
 * It works once ({@link usePhoneProof}) and only for the verification it was
 * made from: a proof read off the wire or out of a log can't join the phone
 * to a second email, nor spend a later code's proof.
 */
export const PHONE_PROOF_TTL_MS = 30 * 60_000;

function sign(
    organizationId: string,
    phoneE164: string,
    until: string,
    verificationId: string,
) {
    return createHmac("sha256", siteCodeSecret())
        .update(
            [
                "phone-proof",
                organizationId,
                phoneE164,
                until,
                verificationId,
            ].join("\n"),
        )
        .digest("hex");
}

export function phoneProofFor(
    organizationId: string,
    phoneE164: string,
    verificationId: string,
    now: Date,
): string {
    const until = String(now.getTime() + PHONE_PROOF_TTL_MS);
    const sig = sign(organizationId, phoneE164, until, verificationId);
    return `${phoneE164}.${until}.${verificationId}.${sig}`;
}

/** What a proof names, or null when it is forged, foreign or stale. */
export function readPhoneProof(
    organizationId: string,
    proof: string,
    now: Date,
): { phoneE164: string; verificationId: string } | null {
    const [phone, until, verificationId, sig] = proof.split(".");
    if (!phone || !until || !verificationId || !sig) return null;
    if (!/^\+\d{8,15}$/.test(phone)) return null;
    if (!(Number(until) > now.getTime())) return null;
    const want = Buffer.from(
        sign(organizationId, phone, until, verificationId),
        "hex",
    );
    const got = Buffer.from(sig, "hex");
    return want.length === got.length && timingSafeEqual(want, got)
        ? { phoneE164: phone, verificationId }
        : null;
}

/**
 * Spend the proof: the verification it was made from is
 * marked used, and a second call finds none. False when it was already
 * spent. Call inside the business's context, after {@link readPhoneProof}.
 */
export async function usePhoneProof(
    organizationId: string,
    proof: { phoneE164: string; verificationId: string },
    now: Date,
): Promise<boolean> {
    const { count } = await prisma.phoneVerification.updateMany({
        where: {
            id: proof.verificationId,
            organizationId,
            module: "ACCOUNT",
            phoneE164: proof.phoneE164,
            status: "VERIFIED",
            proofUsedAt: null,
            verifiedAt: { gte: new Date(now.getTime() - PHONE_PROOF_TTL_MS) },
        },
        data: { proofUsedAt: now },
    });
    return count > 0;
}
