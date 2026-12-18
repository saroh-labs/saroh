/**
 * A list of businesses that failed to load (rate limited, the API down) is
 * not "no business": the shell and Home must not send the person to setup
 * for it. Only a list that loaded empty does.
 */
import { describe, expect, it, vi } from "vitest";

const members = vi.hoisted(() => vi.fn());
vi.mock("@/lib/edition", () => ({ EDITION: "INDIA", PROFILE: {} }));
vi.mock("@/lib/api/http", () => ({
    apiFetch: vi.fn(),
    getActiveOrgId: vi.fn(),
    memberOrganizations: members,
}));

import { organizationsUnreadOnce } from "./service";

describe("an unread list of businesses", () => {
    it("is unread when the API refused or failed", async () => {
        members.mockResolvedValueOnce(null);
        await expect(organizationsUnreadOnce()).resolves.toBe(true);
    });

    it("is read when it loaded, empty or not", async () => {
        members.mockResolvedValueOnce([]);
        await expect(organizationsUnreadOnce()).resolves.toBe(false);
        members.mockResolvedValueOnce([{ id: "org_1" }]);
        await expect(organizationsUnreadOnce()).resolves.toBe(false);
    });
});
