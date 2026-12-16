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
const asked: string[] = vi.hoisted(() => []);
vi.mock("@/lib/emails/service", () => ({
    readEmailList: () => Promise.resolve(LIST),
    readEmailSender: () => Promise.resolve(SENDER),
    readEmailDetail: (key: string) => {
        asked.push(key);
        return Promise.resolve(key === "gone" ? null : { key, label: key });
    },
}));

import {
    emailDetailServer,
    emailListServer,
    emailSenderServer,
} from "@/lib/emails/access";
import {
    expectAuthzMatrix,
    expectReadContract,
    readRequest,
} from "@/lib/query/test-utils";

import { GET as detailGET } from "./email/route";
import { GET, POST } from "./route";
import { GET as senderGET } from "./sender/route";

const as =
    (actions: string[] = ["message:read"]) =>
    () => {
        active.id = "org_a";
        who.actions = actions;
    };

beforeEach(() => {
    as()();
    asked.length = 0;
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
