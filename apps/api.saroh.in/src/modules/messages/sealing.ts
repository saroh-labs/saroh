import type { EncryptionKey } from "../../common/crypto";
import { messagingKey } from "../messaging/messaging-records";

/**
 * The key a business's channel token is sealed with (`MessageChannel`,
 * DEC-306): the `MESSAGING_ENC_KEY` ring Saroh's own sender uses, so no new
 * key to set up; `cli/keys-reseal.ts` moves it with the rest.
 */
export function channelTokenKey(): EncryptionKey {
    return { ...messagingKey(), protects: "a business's messaging channel" };
}
