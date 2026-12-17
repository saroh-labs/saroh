jest.mock("../../env", () => ({
    declaredNodeEnv: "test",
    env: { API_PUBLIC_URL: "https://api.example.com/" },
}));

import {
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
