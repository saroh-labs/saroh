import { describe, expect, it } from "vitest";

import { chatMessagesOf, isChatConfig, mergeMessages } from "./site-chat";

describe("site chat shapes", () => {
    it("takes a config only with a wa.me link or none", () => {
        const base = {
            business: "Prana",
            greeting: "Hi",
            askName: true,
            askContact: false,
            whatsapp: null,
        };
        expect(isChatConfig(base)).toBe(true);
        expect(isChatConfig({ ...base, whatsapp: "https://wa.me/91987" })).toBe(
            true,
        );
        expect(isChatConfig({ ...base, whatsapp: "javascript:alert(1)" })).toBe(
            false,
        );
        expect(isChatConfig(null)).toBe(false);
    });

    it("refuses a list with one odd message", () => {
        const m = {
            id: "a",
            from: "visitor",
            body: "Hi",
            at: "2026-12-18T00:00:00Z",
        };
        expect(chatMessagesOf([m])).toEqual([m]);
        expect(chatMessagesOf([m, { ...m, from: "team" }])).toBeNull();
    });

    it("adds only the new ones", () => {
        const a = { id: "a", from: "visitor" as const, body: "1", at: "x" };
        const b = { id: "b", from: "business" as const, body: "2", at: "y" };
        expect(mergeMessages([a], [a, b]).map((m) => m.id)).toEqual(["a", "b"]);
    });
});
