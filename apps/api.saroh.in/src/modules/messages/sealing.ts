import type { EncryptionKey } from "../../common/crypto";
import { env } from "../../env";
import { messagingKey } from "../messaging/messaging-records";
import { devFallbackAllowed } from "../site-accounts/site-secrets";

/**
 * The key a business's channel token is sealed with (`MessageChannel`,
 * DEC-306): the `MESSAGING_ENC_KEY` ring Saroh's own sender uses, so no new
 * key to set up; `cli/keys-reseal.ts` moves it with the rest. A business's
 * long-lived Meta token is never sealed with the public development key
 * on a server: that fallback stands in only under tests or on a local API
 * (`devFallbackAllowed`), else sealing and opening throw.
 */
export function channelTokenKey(
    allowDev: boolean = devFallbackAllowed(),
): EncryptionKey {
    const key = messagingKey();
    return {
        ...key,
        value: env.MESSAGING_ENC_KEY ?? (allowDev ? key.value : undefined),
        protects: "a business's messaging channel",
    };
}
