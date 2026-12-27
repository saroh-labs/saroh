import { beforeEach, describe, expect, it, vi } from "vitest";

const accountFetch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/customer-session", () => ({ accountFetch }));
// A page load: the browser sent no Origin.
vi.mock("next/headers", () => ({
    headers: () => Promise.resolve(new Headers({ host: "gym.example.com" })),
    cookies: () => Promise.resolve({ get: () => undefined }),
}));

import { batchStanding } from "@/app/[domain]/book/batches/actions";

import { readBatchStanding } from "./batch-standing";

describe("a member's batches on their account page (DEC-315)", () => {
    beforeEach(() => {
        const body = { batches: [], ended: null, plans: [] };
        accountFetch.mockReset().mockResolvedValue({
            ok: true,
            res: Response.json(body),
        });
    });

    it("reads with no Origin, as a page load has none", async () => {
        expect((await readBatchStanding()).ok).toBe(true);
    });

    it("still refuses the action without one", async () => {
        expect(await batchStanding()).toMatchObject({ ok: false, status: 403 });
        expect(accountFetch).not.toHaveBeenCalled();
    });
});
