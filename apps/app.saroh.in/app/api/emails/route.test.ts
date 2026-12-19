/**
 * The Emails area's read routes (DEC-259, DEC-303): `/api/emails`,
 * `/api/emails/email?key=` and `/api/emails/sender` answer what their
 * services give, to whoever may read messages (`message:read`) in the
 * business open in the tab.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const active: { id: string | null } = vi.hoisted(() => ({ id: "org_a" }));
const who: { actions: string[] } = vi.hoisted(() => ({
    actions: ["message:read"],
}));
vi.mock("@/lib/api/http", () => ({
    ACTIVE_ORG_COOKIE: "active_org",
    getActiveOrgId: () => Promise.resolve(active.id),
}));
vi.mock("@/lib/organizations/service", () => ({
    activeOrganizationOnce: () =>
        Promise.resolve({ id: "org_a", actions: who.actions }),
}));
const LIST = {
    groups: [
        {
            label: "Signing in",
            rows: [
                {
                    key: "sign-in-code",
                    label: "Sign-in codes",
                    goesWhen: "When a customer signs in.",
                    switch: null,
                    sentBy: "saroh",
                    editable: false,
                    wording: "saroh",
                    lastEditedAt: null,
                    lastEditedBy: null,
                },
            ],
        },
    ],
    provider: { connected: false },
    canChange: true,
};
const SENDER = {
    fromName: "Prana Yoga Studio",
    fromNameIsDefault: true,
    replyTo: "hello@example.com",
    replyToIsDefault: true,
};
const ADDRESSES = [
    { userId: "u1", name: "Asha", email: "asha@example.com", you: true },
];
const asked: string[] = vi.hoisted(() => []);
const SENDS = { sends: [], next: null };
const OVERVIEW = {
    counts: { sent: 3, delivered: 2, bounced: 1, failed: 0, notSent: 0 },
    problems: [],
    reports: null,
};
const sendsAsked: [string, string | undefined][] = vi.hoisted(() => []);
vi.mock("@/lib/emails/service", () => ({
    readEmailSends: (key: string, cursor?: string) => {
        sendsAsked.push([key, cursor]);
        return Promise.resolve(SENDS);
    },
    readEmailOverview: () => Promise.resolve(OVERVIEW),
    readEmailStops: () => Promise.resolve({ stops: [], more: 0 }),
    readEmailList: () => Promise.resolve(LIST),
    readEmailSender: () => Promise.resolve(SENDER),
    readTestAddresses: () => Promise.resolve(ADDRESSES),
    readEmailDetail: (key: string) => {
        asked.push(key);
        return Promise.resolve(key === "gone" ? null : { key, label: key });
    },
}));

import {
    emailDetailServer,
    emailListServer,
    emailOverviewServer,
    emailSenderServer,
    emailSendsServer,
    emailStopsServer,
    emailTestAddressesServer,
} from "@/lib/emails/access";
import {
    expectAuthzMatrix,
    expectReadContract,
    readRequest,
} from "@/lib/query/test-utils";

import { GET as detailGET } from "./email/route";
import { GET as overviewGET } from "./overview/route";
import { GET, POST } from "./route";
import { GET as senderGET } from "./sender/route";
import { GET as sendsGET } from "./sends/route";
import { GET as stopsGET } from "./stops/route";
import { GET as addressesGET } from "./test-addresses/route";

const as =
    (actions: string[] = ["message:read"]) =>
    () => {
        active.id = "org_a";
        who.actions = actions;
    };

beforeEach(() => {
    as()();
    asked.length = 0;
    sendsAsked.length = 0;
});

describe("/api/emails", () => {
    it("answer what their services give, as JSON", async () => {
        await expectReadContract(emailListServer, GET, "org_a", {});
        await expectReadContract(emailSenderServer, senderGET, "org_a", {});
        await expectReadContract(
            emailDetailServer,
            detailGET,
            "org_a",
            {
                key: "invoice",
            },
            { key: "invoice" },
        );
    });

    it("only to someone who may read messages, in the tab's business", async () => {
        await expectAuthzMatrix(
            {
                "may read messages": { as: as(), status: 200 },
                "a role without message:read": { as: as([]), status: 403 },
                "signed out": {
                    as: () => {
                        as()();
                        active.id = null;
                    },
                    status: 401,
                },
                "another business open in this tab": {
                    as: () => {
                        as()();
                        active.id = "org_b";
                    },
                    status: 409,
                },
            },
            () => GET(readRequest("/api/emails", { orgId: "org_a" })),
        );
    });

    it("who a test can go to: only to someone who may send tests", async () => {
        as(["message:read", "comms:manage"])();
        await expectReadContract(
            emailTestAddressesServer,
            addressesGET,
            "org_a",
            {},
        );
        await expectAuthzMatrix(
            {
                "may send tests": {
                    as: as(["message:read", "comms:manage"]),
                    status: 200,
                },
                "may only read messages": { as: as(), status: 403 },
            },
            () =>
                addressesGET(
                    readRequest("/api/emails/test-addresses", {
                        orgId: "org_a",
                    }),
                ),
        );
    });

    it("one email needs a plain key; another business's is a 404", async () => {
        const ask = (key: string) =>
            detailGET(
                readRequest("/api/emails/email", {
                    orgId: "org_a",
                    params: { key },
                }),
            );
        expect((await ask("../sender")).status).toBe(400);
        expect((await ask("gone")).status).toBe(404);
        expect(asked).toEqual(["gone"]);
    });

    it("answer an email's sends and the overview", async () => {
        await expectReadContract(emailOverviewServer, overviewGET, "org_a", {});
        await expectReadContract(
            emailSendsServer,
            sendsGET,
            "org_a",
            { key: "INVOICE", cursor: "cm123" },
            { key: "INVOICE", cursor: "cm123" },
        );
        expect(sendsAsked.at(-1)).toEqual(["INVOICE", "cm123"]);
    });

    it("answer who stopped an email", async () => {
        await expectReadContract(
            emailStopsServer,
            stopsGET,
            "org_a",
            { key: "MEMBERSHIP" },
            { key: "MEMBERSHIP" },
        );
    });

    it("refuse a send cursor that isn't one", async () => {
        const res = await sendsGET(
            readRequest("/api/emails/sends", {
                orgId: "org_a",
                params: { key: "INVOICE", cursor: "../x" },
            }),
        );
        expect(res.status).toBe(400);
    });

    it("take no other params and only GET", async () => {
        const res = await GET(
            readRequest("/api/emails", {
                orgId: "org_a",
                params: { q: "x" },
            }),
        );
        expect(res.status).toBe(400);
        expect((await POST()).status).toBe(405);
    });
});
