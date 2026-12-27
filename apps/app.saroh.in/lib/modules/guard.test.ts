/**
 * A module the API doesn't name isn't there yet: the app may be live before
 * the API that knows it. Its page is not found, never opened on a guess.
 */
import { beforeEach, expect, it, vi } from "vitest";

import {
    filterNavGroups,
    NAV_GROUPS,
} from "@/components/shared/navigation/nav-items";
import { moduleOn } from "@/lib/contacts/panels";

const list = vi.hoisted(() => vi.fn());
vi.mock("./service", () => ({ listModules: list }));
vi.mock("react", async (real) => ({
    ...(await real<object>()),
    cache: (fn: unknown) => fn,
}));

import { moduleAccess } from "./guard";

const CRM = { key: "CRM", readiness: "ACTIVE", blockers: [] };

beforeEach(() => list.mockReset());

it("hides a module missing from the list", async () => {
    list.mockResolvedValue([CRM]);
    expect(await moduleAccess("MESSAGES")).toEqual({ state: "hidden" });
    expect(await moduleAccess("CRM")).toEqual({ state: "available" });
});

it("with no list at all, opens what every business had, never Emails or Messages", async () => {
    list.mockResolvedValue([]);
    expect(await moduleAccess("CRM")).toEqual({ state: "unknown" });
    for (const key of ["EMAILS", "MESSAGES"]) {
        expect(await moduleAccess(key)).toEqual({ state: "hidden" });
        expect(moduleOn(null, key)).toBe(false);
        expect(moduleOn([CRM], key)).toBe(false);
    }
    expect(moduleOn(null, "CRM")).toBe(true);
    const hrefs = filterNavGroups(NAV_GROUPS, null).flatMap((g) =>
        g.items.flatMap((i) => [
            i.href,
            ...(i.children ?? []).map((c) => c.href),
        ]),
    );
    expect(hrefs).not.toContain("/messages");
    expect(hrefs).not.toContain("/emails");
    expect(hrefs).toContain("/contacts");
});
