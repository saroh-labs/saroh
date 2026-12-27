import { describe, expect, it } from "vitest";

import { fromFacebook, readSignupMessage } from "./embedded-signup";

const FB = "https://www.facebook.com";
const msg = (event: string, data: Record<string, unknown> = {}) =>
    JSON.stringify({ type: "WA_EMBEDDED_SIGNUP", event, data });

describe("Embedded Signup's messages", () => {
    it("listens to facebook.com only", () => {
        expect(fromFacebook(FB)).toBe(true);
        expect(fromFacebook("https://web.facebook.com")).toBe(true);
        expect(fromFacebook("https://facebook.com.example.com")).toBe(false);
        expect(fromFacebook("http://www.facebook.com")).toBe(false);
        expect(
            readSignupMessage(
                "https://evil.example.com",
                msg("FINISH", { waba_id: "1", phone_number_id: "2" }),
            ),
        ).toBeNull();
    });

    it("reads a finish, and the Business app's finish as coexistence", () => {
        expect(
            readSignupMessage(
                FB,
                msg("FINISH", {
                    waba_id: "111",
                    phone_number_id: "222",
                    business_id: "333",
                }),
            ),
        ).toEqual({
            event: "FINISH",
            wabaId: "111",
            phoneNumberId: "222",
            businessId: "333",
            coexistence: false,
        });
        expect(
            readSignupMessage(
                FB,
                msg("FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING", {
                    waba_id: "111",
                    phone_number_id: "222",
                }),
            ),
        ).toMatchObject({ event: "FINISH", coexistence: true });
    });

    it("says cancel and error, and treats a finish with bad ids as an error", () => {
        expect(readSignupMessage(FB, msg("CANCEL"))).toEqual({
            event: "CANCEL",
        });
        expect(readSignupMessage(FB, msg("ERROR"))).toEqual({ event: "ERROR" });
        expect(
            readSignupMessage(
                FB,
                msg("FINISH", { waba_id: "../x", phone_number_id: "2" }),
            ),
        ).toEqual({ event: "ERROR" });
        expect(readSignupMessage(FB, "not json")).toBeNull();
        expect(readSignupMessage(FB, { type: "OTHER" })).toBeNull();
    });
});
