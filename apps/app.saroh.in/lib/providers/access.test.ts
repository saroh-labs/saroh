import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { commsFacts } from "./access";

describe("commsFacts", () => {
    const base = {
        id: "c1",
        channel: "EMAIL",
        provider: "RESEND",
        status: "CONNECTED",
        fromAddress: "hello@example.com",
        attention: null,
        updatedAt: "2026-12-17T00:00:00.000Z",
    } as unknown as Parameters<typeof commsFacts>[0];

    it("keeps a Resend connection's delivery-report setup for the sheet", () => {
        const out = commsFacts({
            ...base,
            reports: { url: "https://api.example.com/x", on: false },
        } as Parameters<typeof commsFacts>[0]);
        expect(out.reports).toEqual({
            url: "https://api.example.com/x",
            on: false,
        });
    });

    it("adds no reports where the API sent none", () => {
        expect("reports" in commsFacts(base)).toBe(false);
    });
});
