/** A timeline from an API before the one feed is a failed read, not an empty history. */
import { beforeEach, expect, it, vi } from "vitest";

const http = vi.hoisted(() => ({ getJson: vi.fn() }));
vi.mock("@/lib/api/http", async (real) => ({
    ...(await real<object>()),
    getJson: http.getJson,
    orgBase: () => Promise.resolve("/organizations/o1"),
}));

import { getContactTimeline } from "./service";

beforeEach(() => http.getJson.mockReset());

const answers = (body: unknown) => http.getJson.mockResolvedValue(body);

it("refuses a timeline without rows, and passes one with them", async () => {
    answers({ items: [] });
    await expect(getContactTimeline("c1", {})).rejects.toThrow("timeline");
    answers({ timezone: "Asia/Kolkata", rows: [], next: null, failed: [] });
    expect((await getContactTimeline("c1", {}))?.rows).toEqual([]);
});
