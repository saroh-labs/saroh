import {
    amountWords,
    bookingEventRow,
    bookingRow,
    itemsWords,
    newestFirst,
    orderRow,
    ordinal,
    parseKinds,
    subscriptionEventRow,
    visitRow,
    windowOf,
} from "./contact-timeline.rows";

const ZONE = "Asia/Kolkata";
const at = (s: string) => new Date(s);

describe("contact timeline rows (DEC-316)", () => {
    it("pages a month back from before", () => {
        const { from, to } = windowOf(at("2026-12-21T10:00:00Z"));
        expect(from.toISOString()).toBe("2026-11-21T10:00:00.000Z");
        expect(to.toISOString()).toBe("2026-12-21T10:00:00.000Z");
    });

    it("reads kinds, dropping unknown words; none is all", () => {
        expect(parseKinds("visits,orders,nope")).toEqual(["visits", "orders"]);
        expect(parseKinds(undefined)).toHaveLength(6);
        expect(parseKinds("nope")).toHaveLength(6);
    });

    it("hides amounts from a role without money access", () => {
        expect(amountWords("1500.00", "INR", false)).toBe("amount hidden");
        expect(amountWords("1500.00", "INR", true)).toBe("₹1,500");
    });

    it("says a QR check-in for a class, and a gym visit", () => {
        const cls = visitRow(
            {
                id: "v1",
                at: at("2026-12-21T01:39:00Z"),
                how: "QR",
                markedBy: null,
                booking: {
                    service: "Powerlifting",
                    startAt: at("2026-12-21T02:00:00Z"),
                },
            },
            ZONE,
        );
        expect(cls.title).toBe("Checked in for Powerlifting 7:30 am");
        expect(cls.how).toBe("7:09 am · Scanned the QR");
        expect(cls.result).toBe("Came");
        const gym = visitRow(
            {
                id: "v2",
                at: at("2026-12-19T03:10:00Z"),
                how: "STAFF",
                markedBy: "Rahul",
                booking: null,
            },
            ZONE,
        );
        expect(gym.title).toBe("Gym visit");
        expect(gym.how).toContain("Checked in by Rahul");
    });

    it("keeps Not marked apart from Didn't come", () => {
        const base = {
            id: "b",
            startAt: at("2026-12-14T01:00:00Z"),
            service: "Barbell basics",
            staff: null,
        };
        const no = bookingRow(
            { ...base, outcome: "NO_SHOW", markedBy: "Kabir" },
            ZONE,
        );
        expect(no.title).toBe("Didn't come to Barbell basics");
        expect(no.tone).toBe("bad");
        const none = bookingRow(
            { ...base, outcome: null, markedBy: null },
            ZONE,
        );
        expect(none.result).toBe("Not marked");
        expect(none.tone).toBe("plain");
    });

    it("says who moved a booking and from when", () => {
        const row = bookingEventRow(
            {
                id: "e",
                bookingId: "b",
                type: "RESCHEDULED",
                at: at("2026-12-15T15:42:00Z"),
                service: "Barbell basics",
                actor: null,
                fromStartAt: at("2026-12-16T01:00:00Z"),
                toStartAt: at("2026-12-17T01:00:00Z"),
                cancelledLate: false,
            },
            ZONE,
            "Ananya",
        );
        expect(row?.title).toBe("Moved Barbell basics to Thu 17 Dec");
        expect(row?.how).toBe(
            "9:12 pm · By Ananya on the site · was Wed 16 Dec",
        );
    });

    it("leaves out membership events a person wouldn't ask about", () => {
        const e = {
            id: "s",
            subscriptionId: "sub",
            at: at("2026-12-01T05:00:00Z"),
            plan: "Monthly",
            actorKind: "JOB",
            actor: null,
            toPlan: null,
        };
        expect(
            subscriptionEventRow(
                { ...e, kind: "COLLECTION_SKIPPED" },
                ZONE,
                "A",
            ),
        ).toBeNull();
        expect(
            subscriptionEventRow({ ...e, kind: "RENEWED" }, ZONE, "A")?.how,
        ).toContain("Automatically");
    });

    it("says a desk sale, how it was matched, and its amount only with money", () => {
        const o = {
            id: "o",
            number: "1042",
            createdAt: at("2026-12-19T03:22:00Z"),
            placedOnline: false,
            status: "COMPLETED",
            stage: "COLLECTED",
            paymentStatus: "PAID",
            total: "240.00",
            currency: "INR",
            items: [
                { name: "Protein bar", quantity: 2 },
                { name: "Shaker", quantity: 1 },
            ],
            linkReason: "PHONE",
        };
        const row = orderRow(o, ZONE, false);
        expect(row.title).toBe("Bought 2 × Protein bar and Shaker");
        expect(row.how).toBe(
            "8:52 am · At the desk · amount hidden · matched by phone number",
        );
        expect(orderRow({ ...o, placedOnline: true }, ZONE, true).title).toBe(
            "Order #1042 · 2 × Protein bar and Shaker",
        );
    });

    it("lists up to three items, then a count", () => {
        const l = (name: string) => ({ name, quantity: 1 });
        expect(itemsWords([l("a"), l("b"), l("c"), l("d"), l("e")])).toBe(
            "a, b, c and 2 more",
        );
        expect(itemsWords([])).toBe("items");
    });

    it("orders newest first and says places in line", () => {
        const a = { at: "2026-12-01T00:00:00Z", id: "a" } as never;
        const b = { at: "2026-12-02T00:00:00Z", id: "b" } as never;
        expect([a, b].sort(newestFirst)).toEqual([b, a]);
        expect(ordinal(2)).toBe("2nd");
        expect(ordinal(11)).toBe("11th");
        expect(ordinal(23)).toBe("23rd");
    });
});
