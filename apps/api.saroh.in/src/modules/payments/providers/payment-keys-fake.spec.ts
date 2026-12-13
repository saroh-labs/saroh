// The test-only PAYMENT_KEYS_FAKE switch, which lets the browser-test stack
// and the help shots pass the connect sheet's key check (DEC-295) without
// calling Razorpay or Cashfree. Honoured only in a test run.
import {
    KeyFakeCashfreeProvider,
    KeyFakeRazorpayProvider,
    paymentKeysFakeAllowed,
} from "./payment-keys-fake";

describe("PAYMENT_KEYS_FAKE: only in a test run", () => {
    it("is on for `1` under Jest or on the CI browser stack", () => {
        expect(
            paymentKeysFakeAllowed("1", { nodeEnvs: ["test", "test"] }),
        ).toBe(true);
        expect(
            paymentKeysFakeAllowed("1", {
                nodeEnvs: [undefined, "development"],
                ci: "1",
            }),
        ).toBe(true);
    });

    it("is off unset, outside a test run, and under production", () => {
        expect(
            paymentKeysFakeAllowed(undefined, { nodeEnvs: ["test", "test"] }),
        ).toBe(false);
        expect(
            paymentKeysFakeAllowed("1", {
                nodeEnvs: ["development", "development"],
            }),
        ).toBe(false);
        expect(
            paymentKeysFakeAllowed("1", {
                nodeEnvs: ["production", "production"],
                ci: "true",
            }),
        ).toBe(false);
    });
});

describe("the faked key check takes test keys only", () => {
    const keySecret = "a-key-secret";

    it("Razorpay: an rzp_test_ key id, never a live one", async () => {
        const fake = new KeyFakeRazorpayProvider();
        await expect(
            fake.verifyCredentials({ keyId: "rzp_test_example", keySecret }),
        ).resolves.toBe("ACCEPTED");
        await expect(
            fake.verifyCredentials({ keyId: "rzp_live_example", keySecret }),
        ).resolves.toBe("REJECTED");
    });

    it("Cashfree: a TEST client id, never a live one", async () => {
        const fake = new KeyFakeCashfreeProvider();
        await expect(
            fake.verifyCredentials({ keyId: "TEST10427c21", keySecret }),
        ).resolves.toBe("ACCEPTED");
        await expect(
            fake.verifyCredentials({ keyId: "10427c21", keySecret }),
        ).resolves.toBe("REJECTED");
    });
});
