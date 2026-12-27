jest.mock("../../env", () => ({
    declaredNodeEnv: "test",
    env: { API_PUBLIC_URL: "https://api.example.com/" },
}));

import { checkInNotice } from "../site-accounts/notices/check-in";
import {
    emailStopSecret,
    emailStopSecrets,
    isStopKind,
    readStopToken,
    stopHeaders,
    stopKindOf,
    stopLinks,
    stopToken,
} from "./email-stop";

const SECRET = "s".repeat(40);
const parts = {
    organizationId: "org_1",
    messageId: "msg_1",
    kind: "BACK_IN_STOCK" as const,
};

describe("email stop tokens (DEC-305)", () => {
    it("reads back what it signed", () => {
        expect(readStopToken(SECRET, stopToken(SECRET, parts))).toEqual(parts);
    });

    it("refuses a forged, changed or foreign token", () => {
        const token = stopToken(SECRET, parts);
        const sig = token.split(".")[3];
        expect(readStopToken("x".repeat(40), token)).toBeNull();
        // Another business, another kind, another message: same signature.
        expect(
            readStopToken(SECRET, `org_2.msg_1.BACK_IN_STOCK.${sig}`),
        ).toBeNull();
        expect(readStopToken(SECRET, `org_1.msg_1.COURSE.${sig}`)).toBeNull();
        expect(
            readStopToken(SECRET, `org_1.msg_2.BACK_IN_STOCK.${sig}`),
        ).toBeNull();
        // Not a kind, no signature, junk.
        const other = stopToken(SECRET, { ...parts, kind: "COURSE" });
        expect(
            readStopToken(SECRET, other.replace("COURSE", "INVOICE")),
        ).toBeNull();
        expect(readStopToken(SECRET, "org_1.msg_1.BACK_IN_STOCK")).toBeNull();
        expect(readStopToken(SECRET, "")).toBeNull();
        expect(readStopToken(SECRET, `${token}.x`)).toBeNull();
    });
});

describe("the stop key", () => {
    const mocked = jest.requireMock<{
        declaredNodeEnv: string;
        env: Record<string, string | undefined>;
    }>("../../env");
    const AUTH = "a".repeat(40);
    const STOP = "b".repeat(40);
    afterEach(() => {
        mocked.declaredNodeEnv = "test";
        delete mocked.env.EMAIL_STOP_SECRET;
        delete mocked.env.BETTER_AUTH_SECRET;
    });

    it("never uses the public dev key on a running server, development included", () => {
        mocked.declaredNodeEnv = "development";
        expect(emailStopSecrets()).toEqual([]);
        expect(emailStopSecret()).toBeNull();
        mocked.declaredNodeEnv = "production";
        expect(emailStopSecrets()).toEqual([]);
    });

    it("without EMAIL_STOP_SECRET, signs with a key derived from the auth secret", () => {
        mocked.declaredNodeEnv = "development";
        mocked.env.BETTER_AUTH_SECRET = AUTH;
        const key = emailStopSecret();
        expect(key).toMatch(/^[0-9a-f]{64}$/);
        expect(key).not.toBe(AUTH);
        const token = stopToken(key ?? "", parts);
        expect(readStopToken(key ?? "", token)).toEqual(parts);
        expect(readStopToken(STOP, token)).toBeNull();
    });

    it("signs with EMAIL_STOP_SECRET once set, and still reads links made before it", () => {
        mocked.env.BETTER_AUTH_SECRET = AUTH;
        const before = stopToken(emailStopSecret() ?? "", parts);
        mocked.env.EMAIL_STOP_SECRET = STOP;
        expect(emailStopSecret()).toBe(STOP);
        expect(
            emailStopSecrets().some((k) => readStopToken(k, before) !== null),
        ).toBe(true);
    });
});

describe("which emails can be stopped", () => {
    it("only those behind a switch alone", () => {
        expect(stopKindOf("BACK_IN_STOCK")).toBe("BACK_IN_STOCK");
        expect(stopKindOf("MEMBERSHIP_PAUSED")).toBe("MEMBERSHIP");
        expect(stopKindOf("ORDER_TRACKING")).toBe("ORDER_DELIVERY");
        expect(stopKindOf("REFUND_SENT")).toBe("REFUND");
        // Always on: what the customer asked for.
        expect(stopKindOf("BOOKING_CONFIRMED")).toBeNull();
        expect(stopKindOf("ORDER_PLACED")).toBeNull();
        expect(stopKindOf("AUTOPAY_PRE_DEBIT")).toBeNull();
        // An invoice is always on unless its sender says it's a renewal.
        expect(stopKindOf("INVOICE_SENT")).toBeNull();
        expect(stopKindOf("INVOICE_SENT", "RENEWAL_INVOICE")).toBe(
            "RENEWAL_INVOICE",
        );
        expect(stopKindOf("INVOICE_REMINDER")).toBeNull();
    });

    it("the email after a check-in, by the member's own stop (DEC-321)", () => {
        // It has no switch among the business's notices, so nothing is
        // said of it until its notice names the stop.
        expect(stopKindOf("CHECK_IN")).toBeNull();
        expect(stopKindOf("CHECK_IN", "CHECK_IN")).toBe("CHECK_IN");
        expect(checkInNotice.stopKind).toBe("CHECK_IN");
        // Its link reads back, and is never another kind's.
        const token = stopToken(SECRET, { ...parts, kind: "CHECK_IN" });
        expect(readStopToken(SECRET, token)).toEqual({
            ...parts,
            kind: "CHECK_IN",
        });
        expect(isStopKind("CHECK_IN")).toBe(true);
        expect(isStopKind("BOOKING_CONFIRMED")).toBe(false);
    });
});

describe("stop links and headers", () => {
    it("the page on the renderer, one-click on the API", () => {
        const links = stopLinks("t.o.k.en");
        expect(links).toEqual({
            page: "https://saroh.app/stop/t.o.k.en",
            oneClick: "https://api.example.com/public/email-stops/t.o.k.en",
        });
        expect(stopHeaders(links)).toEqual({
            "List-Unsubscribe":
                "<https://api.example.com/public/email-stops/t.o.k.en>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        });
        expect(stopHeaders({ ...links, oneClick: null })).toEqual({});
    });
});
