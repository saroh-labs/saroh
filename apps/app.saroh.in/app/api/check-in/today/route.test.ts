/**
 * Today at the desk's read route (DEC-259, DEC-313): Bookings' own gate,
 * the same JSON the page's query holds, and nothing it doesn't ask.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
type Business = { id: string; role: string; actions?: string[] } | null;
const active: { id: string | null } = vi.hoisted(() => ({ id: "org_a" }));
const h = vi.hoisted(() => ({
    business: null as Business,
    today: vi.fn<() => Promise<unknown>>(),
}));
vi.mock("@/lib/api/http", () => ({
    ACTIVE_ORG_COOKIE: "active_org",
    getActiveOrgId: () => Promise.resolve(active.id),
}));
vi.mock("@/lib/organizations/service", () => ({
    activeOrganizationOnce: () => Promise.resolve(h.business),
}));
vi.mock("@/lib/modules/guard", () => ({
    moduleAccess: () => Promise.resolve({ state: "available" }),
    modulesOrUnknown: () => Promise.resolve(null),
}));
vi.mock("@/lib/check-in/service", () => ({
    readCheckInToday: () => h.today(),
    readCheckInSettings: vi.fn(),
    readContactVisits: vi.fn(),
    readPersonOptions: vi.fn(),
}));
vi.mock("@/lib/sites/share-links-read", () => ({
    readWebAddressLinks: () => Promise.resolve(null),
}));

import { checkInTodayServer } from "@/lib/check-in/access";
import {
    expectAuthzMatrix,
    expectReadContract,
    readRequest,
} from "@/lib/query/test-utils";

import { GET, POST } from "./route";

const OWNER = { id: "org_a", role: "OWNER" };
const MEMBER = { id: "org_a", role: "MEMBER", actions: ["booking:read"] };
const REVIEWER = { id: "org_a", role: "REVIEWER", actions: ["site:review"] };
const TODAY = {
    date: "2026-12-21",
    now: "2026-12-21T01:42:00.000Z",
    timezone: "Asia/Kolkata",
    classes: [],
    visits: [],
    notices: [],
    can: { mark: true, byHand: true, takePayment: true },
};

const as = (who: Business) => () => {
    active.id = "org_a";
    h.business = who;
    h.today.mockReset();
    h.today.mockResolvedValue(TODAY);
};
const read = () => GET(readRequest("/api/check-in/today", { orgId: "org_a" }));

beforeEach(() => as(OWNER)());

describe("/api/check-in/today", () => {
    it("answers what the page's query holds", async () => {
        await expectReadContract(checkInTodayServer, GET, "org_a", {}, {});
    });

    it("is Bookings' gate: staff with bookings read it, a Reviewer never", async () => {
        await expectAuthzMatrix(
            {
                owner: { as: as(OWNER), status: 200 },
                member: { as: as(MEMBER), status: 200 },
                reviewer: { as: as(REVIEWER), status: 403 },
                "signed out": {
                    as: () => {
                        as(null)();
                        active.id = null;
                    },
                    status: 401,
                },
            },
            read,
        );
    });

    it("takes no question and no write", async () => {
        const res = await GET(
            readRequest("/api/check-in/today", {
                orgId: "org_a",
                params: { date: "x" },
            }),
        );
        expect(res.status).toBe(400);
        expect((await POST()).status).toBe(405);
    });
});
