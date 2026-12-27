import { describe, expect, it } from "vitest";

import {
    ALL_QUERY,
    countLine,
    editors,
    filterGroups,
    mayFlip,
    narrowed,
    phoneWordingLine,
    subjectParts,
} from "./list";
import type { EmailGroup, EmailRow } from "./queries";

const row = (over: Partial<EmailRow>): EmailRow => ({
    key: "k",
    label: "An email",
    goesWhen: "When it happens.",
    switch: { kind: "K", on: true, canChange: true },
    sentBy: "business",
    editable: true,
    wording: "saroh",
    lastEditedAt: null,
    lastEditedBy: null,
    ...over,
});

const GROUPS: EmailGroup[] = [
    {
        label: "Signing in",
        rows: [
            row({
                key: "sign-in-code",
                label: "Sign-in codes",
                switch: null,
                sentBy: "saroh",
            }),
        ],
    },
    {
        label: "Invoices and payments",
        rows: [
            row({
                key: "invoice",
                label: "Invoices and receipts",
                subject: "Invoice {Invoice number} from {Business name}",
                switch: null,
                wording: "edited",
                lastEditedBy: "Akash",
                lastEditedAt: "2026-12-14T10:00:00.000Z",
            }),
            row({ key: "refund", label: "Refunds" }),
            row({
                key: "overdue",
                label: "Overdue reminders",
                switch: { kind: "OVERDUE", on: false, canChange: true },
            }),
        ],
    },
];

describe("the email list's filters", () => {
    it("keeps everything with nothing narrowed", () => {
        expect(filterGroups(GROUPS, ALL_QUERY)).toEqual(GROUPS);
        expect(narrowed(ALL_QUERY)).toBe(false);
    });

    it("finds by name, when it goes or subject words, and drops emptied groups", () => {
        const found = filterGroups(GROUPS, { ...ALL_QUERY, q: "invoice num" });
        expect(found.map((g) => g.label)).toEqual(["Invoices and payments"]);
        expect(found[0].rows.map((r) => r.key)).toEqual(["invoice"]);
    });

    it("on counts always-on emails as on; off only switches that are off", () => {
        const keys = (on: "on" | "off" | "always") =>
            filterGroups(GROUPS, { ...ALL_QUERY, on }).flatMap((g) =>
                g.rows.map((r) => r.key),
            );
        expect(keys("on")).toEqual(["sign-in-code", "invoice", "refund"]);
        expect(keys("off")).toEqual(["overdue"]);
        expect(keys("always")).toEqual(["sign-in-code", "invoice"]);
    });

    it("narrows by who edited, or to Saroh's wording", () => {
        const by = (b: string) =>
            filterGroups(GROUPS, { ...ALL_QUERY, by: b }).flatMap((g) =>
                g.rows.map((r) => r.key),
            );
        expect(by("Akash")).toEqual(["invoice"]);
        expect(by("saroh")).toEqual(["sign-in-code", "refund", "overdue"]);
        expect(editors(GROUPS)).toEqual(["Akash"]);
    });
});

describe("the count", () => {
    it("says how many and how many optional ones are on", () => {
        expect(countLine(GROUPS, GROUPS)).toBe("4 emails · 1 of 2 optional on");
        const some = filterGroups(GROUPS, { ...ALL_QUERY, on: "off" });
        expect(countLine(GROUPS, some)).toBe(
            "1 of 4 emails · 1 of 2 optional on",
        );
    });
});

describe("a row's words", () => {
    it("splits a subject into words and detail chips", () => {
        expect(
            subjectParts("Invoice {Invoice number} from {Business name}"),
        ).toEqual([
            { text: "Invoice " },
            { detail: "Invoice number" },
            { text: " from " },
            { detail: "Business name" },
        ]);
    });

    it("the phone's line: sent by Saroh, or whose wording", () => {
        const [codes] = GROUPS[0].rows;
        const [invoice, refund] = GROUPS[1].rows;
        expect(phoneWordingLine(codes)).toBe("Sent by Saroh");
        expect(phoneWordingLine(invoice)).toBe("Your wording · Akash");
        expect(phoneWordingLine(refund)).toBeNull();
    });

    it("a switch flips only for someone who may and where it can", () => {
        const [, refund] = GROUPS[1].rows;
        expect(mayFlip(refund, true)).toBe(true);
        expect(mayFlip(refund, false)).toBe(false);
        expect(
            mayFlip(
                row({ switch: { kind: "K", on: true, canChange: false } }),
                true,
            ),
        ).toBe(false);
        expect(mayFlip(GROUPS[0].rows[0], true)).toBe(false);
    });
});
