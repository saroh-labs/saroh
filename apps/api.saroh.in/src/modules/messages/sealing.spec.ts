import { channelTokenKey } from "./sealing";

describe("channelTokenKey", () => {
    it("uses the public development key only where the dev fallback is allowed", () => {
        // Jest runs without MESSAGING_ENC_KEY.
        expect(channelTokenKey(true).value).toBeTruthy();
        expect(channelTokenKey(false).value).toBeUndefined();
    });
});
