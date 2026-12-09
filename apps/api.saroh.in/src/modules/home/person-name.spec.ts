import { contactFullName, contactName } from "../invoices/serialize";
import { personName } from "./home-model";

/**
 * Who a row is, for the team: a name, else a real email, and never a
 * reserved placeholder address standing in for either (DEC-049).
 */
const PHONE_ONLY = "phone+4f6c1a52-0c1d-4a55-9a53-1f2d0c1b7a10@phone.invalid";
const ACCOUNT_ONLY = "account+acc_1@account.invalid";

describe("contactName", () => {
    it("is the name when there is one", () => {
        expect(
            contactName({
                firstName: "Asha",
                lastName: "Rao",
                email: "asha@example.com",
            }),
        ).toBe("Asha Rao");
        expect(
            contactName({
                firstName: null,
                lastName: "Rao",
                email: PHONE_ONLY,
            }),
        ).toBe("Rao");
    });

    it("falls back to a real email, as before", () => {
        expect(
            contactName({
                firstName: null,
                lastName: " ",
                email: "asha@example.com",
            }),
        ).toBe("asha@example.com");
    });

    it("never shows a placeholder: a phone-only contact has no name", () => {
        for (const email of [PHONE_ONLY, ACCOUNT_ONLY]) {
            expect(
                contactName({ firstName: null, lastName: null, email }),
            ).toBe("No name");
        }
    });
});

describe("contactFullName", () => {
    it("is the name or null, never the email", () => {
        expect(contactFullName({ firstName: "Asha", lastName: null })).toBe(
            "Asha",
        );
        expect(contactFullName({ firstName: null, lastName: "" })).toBeNull();
    });
});

describe("personName", () => {
    it("is the name when there is one", () => {
        expect(
            personName({
                firstName: "Asha",
                lastName: "Rao",
                email: PHONE_ONLY,
            }),
        ).toBe("Asha Rao");
    });

    it("falls back to a real email, as before", () => {
        expect(personName({ email: " asha@example.com " })).toBe(
            "asha@example.com",
        );
    });

    it("is null for a placeholder, a blank email or none", () => {
        for (const email of [PHONE_ONLY, ACCOUNT_ONLY, "", "  ", null]) {
            expect(personName({ firstName: null, email })).toBeNull();
        }
        expect(personName({})).toBeNull();
    });
});
