import { describe, expect, it } from "vitest";

import type { TimelineItem } from "./timeline";
import {
    channelChips,
    consentSource,
    consentWords,
    itemFrom,
    statusWords,
} from "./timeline";

const item = (over: Partial<TimelineItem>): TimelineItem => ({
    source: "conversation",
    id: "m1",
    channel: "WHATSAPP",
    direction: "IN",
    status: null,
    template: null,
    subject: null,
    body: "Hi",
    author: null,
    at: "2026-12-05T10:00:00Z",
    ...over,
});

describe("the customer's Messages tab words (WA14)", () => {
    it("offers a chip per channel they have, in a fixed order", () => {
        expect(
            channelChips([
                item({ channel: "EMAIL" }),
                item({ channel: "WHATSAPP" }),
                item({ channel: "EMAIL" }),
            ]),
        ).toEqual(["WHATSAPP", "EMAIL"]);
    });

    it("says who wrote and how", () => {
        expect(itemFrom(item({}), "Meera")).toBe("Meera");
        expect(itemFrom(item({ channel: "WEBSITE" }), "Meera")).toBe(
            "Meera · on their account",
        );
        expect(
            itemFrom(item({ direction: "OUT", template: "booking" }), "Meera"),
        ).toBe("Sent automatically");
        expect(
            itemFrom(item({ direction: "OUT", author: "Akash" }), "Meera"),
        ).toBe("Akash");
        expect(itemFrom(item({ direction: "NOTE", author: "Ritu" }), "M")).toBe(
            "Note by Ritu",
        );
    });

    it("says a send's status only for what was sent", () => {
        expect(statusWords(item({ status: "RECEIVED" }))).toBeNull();
        expect(statusWords(item({ direction: "OUT", status: "READ" }))).toBe(
            "Read",
        );
    });

    it("words a consent and why", () => {
        const d = () => "3 Dec";
        expect(consentWords(null, d)).toBe("Not asked");
        const stop = {
            status: "REVOKED" as const,
            source: "whatsapp_user_preferences",
            at: "2026-12-03T00:00:00Z",
            theirs: true,
        };
        expect(consentWords(stop, d)).toBe("Stopped · 3 Dec");
        expect(consentSource(stop)).toMatch(/Only they can turn it back on/);
    });
});
