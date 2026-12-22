/**
 * Messages › Settings' read routes (DEC-259, DEC-306, U4):
 * `/api/messages/quick-replies`, `/api/messages/settings` and
 * `/api/messages/opt-in` answer what their services give, to whoever may
 * read messages (`message:read`) in the business open in the tab.
 */
import { beforeEach, describe, it, vi } from "vitest";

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
vi.mock("@/lib/messages/settings-service", () => ({
    readQuickReplies: () =>
        Promise.resolve({
            replies: [
                {
                    id: "qr_1",
                    shortcut: "trial",
                    body: "Your first class is free!",
                    updatedAt: "2026-12-17T10:00:00.000Z",
                },
            ],
            canChange: true,
        }),
    readMessagesSettings: () =>
        Promise.resolve({
            assignMode: "NONE",
            alertAfterMinutes: 10,
            awayOn: false,
            awayMessage: null,
            canChange: true,
        }),
    readOptIn: () =>
        Promise.resolve({
            connected: false,
            number: null,
            link: null,
            text: "Hi! Please send me updates and offers.",
        }),
}));

import {
    messagesSettingsServer,
    optInServer,
    quickRepliesServer,
} from "@/lib/messages/settings-access";
import {
    expectAuthzMatrix,
    expectReadContract,
    readRequest,
} from "@/lib/query/test-utils";

import { GET as optInGET } from "../opt-in/route";
import { GET as quickRepliesGET } from "../quick-replies/route";
import { GET } from "./route";

const as =
    (actions: string[] = ["message:read"]) =>
    () => {
        active.id = "org_a";
        who.actions = actions;
    };

beforeEach(() => as()());

const ROUTES = [
    ["/api/messages/settings", GET],
    ["/api/messages/quick-replies", quickRepliesGET],
    ["/api/messages/opt-in", optInGET],
] as const;

describe("/api/messages settings reads", () => {
    it("answer what their services give, as JSON", async () => {
        await expectReadContract(messagesSettingsServer, GET, "org_a", {});
        await expectReadContract(
            quickRepliesServer,
            quickRepliesGET,
            "org_a",
            {},
        );
        await expectReadContract(optInServer, optInGET, "org_a", {});
    });

    it.each(ROUTES)(
        "%s: only to someone who may read messages, in the tab's business",
        async (path, handler) => {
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
                () => handler(readRequest(path, { orgId: "org_a" })),
            );
        },
    );
});
