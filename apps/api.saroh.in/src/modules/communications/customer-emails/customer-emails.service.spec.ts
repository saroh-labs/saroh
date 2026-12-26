// U7: Emails — the list, draft rules, the Look, who may, and test sends.
jest.mock("@saroh/database", () => ({
    prisma: {
        emailTemplate: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
            create: jest.fn(),
            updateMany: jest.fn(),
            update: jest.fn(),
            deleteMany: jest.fn(),
        },
        emailLook: {
            findUnique: jest.fn(),
            create: jest.fn(),
            updateMany: jest.fn(),
            update: jest.fn(),
            deleteMany: jest.fn(),
        },
        user: { findMany: jest.fn() },
        membership: { findMany: jest.fn(), findUnique: jest.fn() },
        communicationProvider: { findUnique: jest.fn() },
        organization: { findUnique: jest.fn() },
        businessProfile: { findUnique: jest.fn() },
        site: { findFirst: jest.fn() },
        customerEmailSender: { findUnique: jest.fn() },
        message: { groupBy: jest.fn() },
    },
}));
jest.mock("../../../common/email", () => ({
    sendCustomerEmailTest: jest.fn(),
}));
jest.mock("../message-send.handler", () => ({
    openCommsCredentials: () => ({ apiKey: "test-key" }),
}));

import {
    BadGatewayException,
    BadRequestException,
    ConflictException,
    ForbiddenException,
    HttpException,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";
import { DEFAULT_BUSINESS_LOOK } from "@saroh/email-blocks";

import type { OrganizationContext } from "../../../common/types/organization-context";
import type { AuthUser } from "../../../common/types/store-context";
import type { OrgAction } from "../../organizations/organization-actions";
import { FixedWindowRateLimiter } from "../../rate-limits/fixed-window";
import type { NoticeSettingsService } from "../notice-settings.service";
import type { CommsProviderFactory } from "../providers/provider.port";
import { CustomerEmailsService } from "./customer-emails.service";
import { defaultDocument } from "./defaults";

const codeDoc = () => defaultDocument("SIGN_IN_CODE");

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>;

const read = jest.fn();
const moduleOn = jest.fn();
const providerSend = jest.fn();
const sarohSend = jest.fn();
const factory = {
    get: jest.fn(() => ({ send: providerSend })),
} as unknown as CommsProviderFactory;

function service(limit = 100, businessLimit = 100) {
    return new CustomerEmailsService(
        { read, moduleOn } as unknown as NoticeSettingsService,
        factory,
        new FixedWindowRateLimiter(limit, 60_000),
        sarohSend,
        new FixedWindowRateLimiter(businessLimit, 3_600_000),
    );
}

function ctx(actions?: OrgAction[]): OrganizationContext {
    return {
        organizationId: "org_1",
        userId: "user_1",
        role: "OWNER",
        roleKey: "OWNER",
        ...(actions ? { actions: new Set(actions) } : {}),
    };
}

const user: AuthUser = {
    id: "user_1",
    email: "owner@example.com",
    emailVerified: true,
};

/** Every switch listed and on, as the notice settings would read them. */
function switches(kinds: string[], emailConnected = true) {
    read.mockResolvedValue({
        emailConnected,
        canChange: true,
        notices: kinds.map((kind) => ({
            kind,
            says: `${kind} words`,
            on: true,
            offered: true,
        })),
    });
}

beforeEach(() => {
    jest.clearAllMocks();
    switches(["RENEWAL_INVOICE", "OVERDUE_REMINDERS", "COURSE"]);
    moduleOn.mockResolvedValue(true);
    db.emailTemplate.findMany.mockResolvedValue([]);
    db.emailTemplate.findUnique.mockResolvedValue(null);
    db.emailLook.findUnique.mockResolvedValue(null);
    db.user.findMany.mockResolvedValue([]);
    db.communicationProvider.findUnique.mockResolvedValue(null);
    db.organization.findUnique.mockResolvedValue({ name: "Prana Yoga Studio" });
    db.businessProfile.findUnique.mockResolvedValue(null);
    db.site.findFirst.mockResolvedValue(null);
    db.customerEmailSender.findUnique.mockResolvedValue(null);
    db.emailTemplate.updateMany.mockResolvedValue({ count: 1 });
    db.emailLook.updateMany.mockResolvedValue({ count: 1 });
    db.message.groupBy.mockResolvedValue([]);
});

describe("the list", () => {
    it("lists only rows whose module and switch are there, with the wording", async () => {
        moduleOn.mockImplementation((_c: unknown, m: string) =>
            Promise.resolve(m !== "COMMERCE"),
        );
        db.emailTemplate.findMany.mockResolvedValue([
            {
                kind: "INVOICE_SENT",
                published: { any: 1 },
                updatedAt: new Date("2026-12-16T10:00:00Z"),
                updatedByUserId: "user_2",
            },
        ]);
        db.user.findMany.mockResolvedValue([{ id: "user_2", name: "Asha" }]);
        db.message.groupBy.mockResolvedValue([
            {
                template: "INVOICE_REMINDER",
                _max: { createdAt: new Date("2026-12-15T09:00:00Z") },
            },
            {
                template: "INVOICE_SENT",
                _max: { createdAt: new Date("2026-12-14T09:00:00Z") },
            },
        ]);
        const view = await service().list(ctx());
        // When each row last went: its messages' latest, the business's own.
        expect(db.message.groupBy.mock.calls[0][0].where).toMatchObject({
            organizationId: "org_1",
            status: { in: ["QUEUED", "SENT"] },
        });
        const keys = view.groups.flatMap((g) => g.rows.map((r) => r.key));
        expect(keys).toEqual([
            "SIGN_IN_CODE",
            "BOOKING",
            "CHECK_IN",
            "COURSE",
            "INVOICE",
            "RENEWAL_INVOICE",
            "OVERDUE_REMINDERS",
        ]);
        expect(view.groups.map((g) => g.label)).not.toContain("Orders");
        const invoice = view.groups
            .flatMap((g) => g.rows)
            .find((r) => r.key === "INVOICE");
        expect(invoice).toMatchObject({
            switch: null,
            wording: "edited",
            editable: true,
            lastEditedBy: "Asha",
            sentBy: "business",
            lastSentAt: new Date("2026-12-15T09:00:00Z"),
        });
        const course = view.groups
            .flatMap((g) => g.rows)
            .find((r) => r.key === "COURSE");
        expect(course).toMatchObject({
            switch: { kind: "COURSE", on: true, canChange: true },
            editable: true,
            wording: "saroh",
            lastSentAt: null,
        });
        expect(view.provider.connected).toBe(true);
    });

    it("says Saroh sends sign-in codes while no email service is connected", async () => {
        switches([], false);
        const view = await service().list(ctx());
        expect(view.groups[0].rows[0]).toMatchObject({
            key: "SIGN_IN_CODE",
            sentBy: "saroh",
            editable: false,
        });
    });

    it("lets the business word its sign-in codes only while its email service sends them", async () => {
        db.emailTemplate.findMany.mockResolvedValue([
            {
                id: "t1",
                kind: "SIGN_IN_CODE",
                draft: codeDoc(),
                published: codeDoc(),
                revision: 1,
                updatedAt: new Date(),
                updatedByUserId: null,
            },
        ]);
        const on = await service().detail(ctx(), "SIGN_IN_CODE");
        expect(on.messages[0]).toMatchObject({ editable: true });
        expect(on.messages[0].published).not.toBeNull();
        expect(on.messages[0].details.map((d) => d.key)).toEqual([
            "business",
            "minutes",
            "code",
        ]);
        expect((await service().list(ctx())).groups[0].rows[0]).toMatchObject({
            editable: true,
            sentBy: "business",
            wording: "edited",
        });

        switches([], false);
        const off = await service().detail(ctx(), "SIGN_IN_CODE");
        expect(off.messages[0]).toMatchObject({
            editable: false,
            draft: null,
            published: null,
        });
        expect(off.messages[0].default).not.toBeNull();
        expect((await service().list(ctx())).groups[0].rows[0]).toMatchObject({
            editable: false,
            sentBy: "saroh",
            wording: "saroh",
        });
        await expect(
            service().saveDraft(ctx(), "SIGN_IN_CODE", "SIGN_IN_CODE", {
                doc: codeDoc(),
                revision: 0,
            }),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("needs message:read", async () => {
        await expect(service().list(ctx([]))).rejects.toBeInstanceOf(
            ForbiddenException,
        );
        await expect(
            service().detail(ctx([]), "INVOICE"),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("says whether the reader can change one email", async () => {
        expect((await service().detail(ctx(), "INVOICE")).canChange).toBe(true);
        expect(
            (await service().detail(ctx(["message:read"]), "INVOICE"))
                .canChange,
        ).toBe(false);
    });

    it("fills the business-name sample with the business's own name", async () => {
        db.organization.findUnique.mockResolvedValue({
            name: "Northwind Supply",
        });
        const out = await service().detail(ctx(), "INVOICE");
        const sample = out.messages[0].details.find(
            (d) => d.key === "business",
        )?.sample;
        expect(sample).toBe("Northwind Supply");
    });

    it("404s a row that isn't listed", async () => {
        await expect(
            service().detail(ctx(), "ORDER_DELIVERY"),
        ).rejects.toBeInstanceOf(NotFoundException);
    });
});

describe("drafts", () => {
    const doc = defaultDocument("INVOICE_SENT");

    it("needs comms:manage", async () => {
        await expect(
            service().saveDraft(
                ctx(["message:read"]),
                "INVOICE",
                "INVOICE_SENT",
                {
                    doc,
                    revision: 0,
                },
            ),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("creates the row from revision 0, and updates only the revision named", async () => {
        await service().saveDraft(ctx(), "INVOICE", "INVOICE_SENT", {
            doc,
            revision: 0,
        });
        expect(db.emailTemplate.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                organizationId: "org_1",
                kind: "INVOICE_SENT",
                revision: 1,
            }),
        });
        await service().saveDraft(ctx(), "INVOICE", "INVOICE_SENT", {
            doc,
            revision: 3,
        });
        expect(db.emailTemplate.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    organizationId: "org_1",
                    kind: "INVOICE_SENT",
                    revision: 3,
                },
            }),
        );
    });

    it("409s a save made from an older revision", async () => {
        db.emailTemplate.updateMany.mockResolvedValue({ count: 0 });
        await expect(
            service().saveDraft(ctx(), "INVOICE", "INVOICE_SENT", {
                doc,
                revision: 2,
            }),
        ).rejects.toBeInstanceOf(ConflictException);
        db.emailTemplate.create.mockRejectedValue(
            Object.assign(new Error("unique"), { code: "P2002" }),
        );
        await expect(
            service().saveDraft(ctx(), "INVOICE", "INVOICE_SENT", {
                doc,
                revision: 0,
            }),
        ).rejects.toBeInstanceOf(ConflictException);
    });

    it("400s a draft that drops a locked block", async () => {
        await expect(
            service().saveDraft(ctx(), "INVOICE", "INVOICE_SENT", {
                doc: {
                    ...doc,
                    blocks: doc.blocks.filter((b) => b.id !== "invoice"),
                },
                revision: 0,
            }),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("400s trusted HTML and a document that doesn't parse", async () => {
        await expect(
            service().saveDraft(ctx(), "INVOICE", "INVOICE_SENT", {
                doc: {
                    ...doc,
                    blocks: [
                        ...doc.blocks,
                        { type: "trusted", id: "x", html: "<b>" },
                    ],
                },
                revision: 0,
            }),
        ).rejects.toBeInstanceOf(BadRequestException);
        await expect(
            service().saveDraft(ctx(), "INVOICE", "INVOICE_SENT", {
                doc: { blocks: "no" },
                revision: 0,
            }),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(db.emailTemplate.create).not.toHaveBeenCalled();
    });

    it("400s Saroh's {{ }} fill-ins typed into an email", async () => {
        await expect(
            service().saveDraft(ctx(), "INVOICE", "INVOICE_SENT", {
                doc: {
                    ...doc,
                    blocks: [
                        ...doc.blocks,
                        {
                            type: "text",
                            id: "slot",
                            paragraphs: [[{ text: "Pay: {{secret_link}}" }]],
                        },
                    ],
                },
                revision: 0,
            }),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(db.emailTemplate.create).not.toHaveBeenCalled();
    });

    it("400s a detail the email doesn't offer, a built-in name among them", async () => {
        await expect(
            service().saveDraft(ctx(), "INVOICE", "INVOICE_SENT", {
                doc: {
                    ...doc,
                    blocks: [
                        ...doc.blocks,
                        {
                            type: "text",
                            id: "odd",
                            paragraphs: [[{ detail: "constructor" }]],
                        },
                    ],
                },
                revision: 0,
            }),
        ).rejects.toThrow("This email uses a detail it doesn't have.");
        expect(db.emailTemplate.create).not.toHaveBeenCalled();
    });

    it("saves any message's words, keeps a locked link, and refuses one that isn't the row's", async () => {
        db.emailTemplate.create.mockReset();
        await expect(
            service().saveDraft(ctx(), "INVOICE", "AUTOPAY_CANCELLED", {
                doc: defaultDocument("AUTOPAY_CANCELLED"),
                revision: 0,
            }),
        ).resolves.toBeDefined();
        const setUp = defaultDocument("AUTOPAY_SET_UP_LINK");
        await expect(
            service().saveDraft(ctx(), "INVOICE", "AUTOPAY_SET_UP_LINK", {
                doc: {
                    ...setUp,
                    blocks: setUp.blocks.filter((b) => b.type !== "button"),
                },
                revision: 0,
            }),
        ).rejects.toBeInstanceOf(BadRequestException);
        await expect(
            service().saveDraft(ctx(), "INVOICE", "BOOKING_CONFIRMED", {
                doc,
                revision: 0,
            }),
        ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("keeps a sign-in code in its one locked block: never removed, linked or repeated", async () => {
        db.emailTemplate.create.mockReset();
        const save = (doc: unknown) =>
            service().saveDraft(ctx(), "SIGN_IN_CODE", "SIGN_IN_CODE", {
                doc: doc as Record<string, unknown>,
                revision: 0,
            });
        const base = codeDoc();
        const refused = [
            { ...base, blocks: base.blocks.filter((b) => b.id !== "code") },
            { ...base, subject: [...base.subject, { detail: "code" }] },
            {
                ...base,
                blocks: [
                    ...base.blocks,
                    {
                        type: "button",
                        id: "go",
                        label: "Sign in",
                        href: { detail: "code" },
                    },
                ],
            },
            {
                ...base,
                blocks: [
                    ...base.blocks,
                    { type: "code", id: "again", detail: "code" },
                ],
            },
            {
                ...base,
                blocks: base.blocks.map((b) =>
                    b.id === "code" ? { ...b, detail: "minutes" } : b,
                ),
            },
        ];
        for (const doc of refused) {
            await expect(save(doc)).rejects.toBeInstanceOf(BadRequestException);
        }
        expect(db.emailTemplate.create).not.toHaveBeenCalled();
        // Moved and restyled is fine.
        const moved = {
            ...base,
            blocks: [...base.blocks].reverse(),
        };
        await save(moved);
        expect(db.emailTemplate.create).toHaveBeenCalledTimes(1);
    });

    it("publishes the draft, and 409s with nothing saved", async () => {
        await expect(
            service().publish(ctx(), "INVOICE", "INVOICE_SENT"),
        ).rejects.toBeInstanceOf(ConflictException);
        db.emailTemplate.findUnique.mockResolvedValue({
            id: "et_1",
            draft: doc,
            published: null,
            revision: 1,
        });
        await service().publish(ctx(), "INVOICE", "INVOICE_SENT");
        expect(db.emailTemplate.update).toHaveBeenCalledWith({
            where: { id: "et_1" },
            data: expect.objectContaining({ published: doc }),
        });
    });

    it("discards to the published copy, and reset deletes the row", async () => {
        db.emailTemplate.findUnique.mockResolvedValue({
            id: "et_1",
            draft: doc,
            published: doc,
            revision: 4,
        });
        await service().discard(ctx(), "INVOICE", "INVOICE_SENT");
        expect(db.emailTemplate.update).toHaveBeenCalledWith({
            where: { id: "et_1" },
            data: expect.objectContaining({ draft: doc }),
        });
        await service().reset(ctx(), "INVOICE", "INVOICE_SENT");
        expect(db.emailTemplate.deleteMany).toHaveBeenCalledWith({
            where: { organizationId: "org_1", kind: "INVOICE_SENT" },
        });
    });
});

describe("the Look", () => {
    it("saves a valid look and 400s an invalid one", async () => {
        await service().saveLookDraft(ctx(), {
            look: DEFAULT_BUSINESS_LOOK,
            revision: 0,
        });
        expect(db.emailLook.create).toHaveBeenCalled();
        await expect(
            service().saveLookDraft(ctx(), {
                look: { ...DEFAULT_BUSINESS_LOOK, colour: "url(javascript:x)" },
                revision: 0,
            }),
        ).rejects.toBeInstanceOf(BadRequestException);
        db.emailLook.updateMany.mockResolvedValue({ count: 0 });
        await expect(
            service().saveLookDraft(ctx(), {
                look: DEFAULT_BUSINESS_LOOK,
                revision: 5,
            }),
        ).rejects.toBeInstanceOf(ConflictException);
    });

    it("needs comms:manage to change", async () => {
        await expect(
            service().publishLook(ctx(["message:read"])),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });
});

describe("test sends", () => {
    it("go to the signed-in person's own address through Saroh without a provider", async () => {
        const res = await service().sendTest(
            ctx(),
            user,
            "INVOICE",
            "INVOICE_SENT",
        );
        expect(res).toEqual({ sentTo: "o***@example.com", via: "saroh" });
        expect(sarohSend).toHaveBeenCalledWith(
            "owner@example.com",
            expect.objectContaining({
                subject: expect.stringContaining(
                    "Invoice INV-0042 from Prana Yoga Studio: ",
                ),
                html: expect.stringContaining("Hi Meera,"),
            }),
            "INDIA",
        );
        expect(providerSend).not.toHaveBeenCalled();
    });

    it("go through the business's own email service when it has one", async () => {
        db.communicationProvider.findUnique.mockResolvedValue({
            channel: "EMAIL",
            provider: "RESEND",
            status: "CONNECTED",
            fromAddress: "hello@example.com",
        });
        const res = await service().sendTest(
            ctx(),
            user,
            "INVOICE",
            "INVOICE_SENT",
        );
        expect(res.via).toBe("business");
        expect(providerSend).toHaveBeenCalledWith(
            expect.objectContaining({
                to: "owner@example.com",
                subject: expect.stringMatching(/^\[Test\] /),
            }),
        );
    });

    it("are refused to an unverified address, and past the limit", async () => {
        await expect(
            service().sendTest(
                ctx(),
                { ...user, emailVerified: false },
                "INVOICE",
                "INVOICE_SENT",
            ),
        ).rejects.toBeInstanceOf(ForbiddenException);
        const s = service(1);
        await s.sendTest(ctx(), user, "INVOICE", "INVOICE_SENT");
        await expect(
            s.sendTest(ctx(), user, "INVOICE", "INVOICE_SENT"),
        ).rejects.toBeInstanceOf(HttpException);
        expect(sarohSend).toHaveBeenCalledTimes(1);
    });

    it("stop past the business's hourly limit, whoever sends", async () => {
        const s = service(100, 1);
        await s.sendTest(ctx(), user, "INVOICE", "INVOICE_SENT");
        await expect(
            s.sendTest(
                ctx(),
                { ...user, id: "user_2" },
                "INVOICE",
                "INVOICE_SENT",
            ),
        ).rejects.toBeInstanceOf(HttpException);
    });

    it("say plainly when the business's email service refuses", async () => {
        db.communicationProvider.findUnique.mockResolvedValue({
            channel: "EMAIL",
            provider: "RESEND",
            status: "CONNECTED",
            fromAddress: "hello@example.com",
        });
        providerSend.mockRejectedValueOnce(new Error("Resend 401"));
        await expect(
            service().sendTest(ctx(), user, "INVOICE", "INVOICE_SENT"),
        ).rejects.toBeInstanceOf(BadGatewayException);
    });

    it("go to another verified member of this business when chosen", async () => {
        db.membership.findUnique.mockResolvedValue({
            user: { email: "asha@example.com", emailVerified: true },
        });
        const res = await service().sendTest(
            ctx(),
            user,
            "INVOICE",
            "INVOICE_SENT",
            "user_2",
        );
        expect(res.sentTo).toBe("a***@example.com");
        expect(db.membership.findUnique).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    organizationId_userId: {
                        organizationId: "org_1",
                        userId: "user_2",
                    },
                },
            }),
        );
        expect(sarohSend).toHaveBeenCalledWith(
            "asha@example.com",
            expect.anything(),
            "INDIA",
        );
    });

    it("refuse someone outside the business, or not verified", async () => {
        db.membership.findUnique.mockResolvedValueOnce(null);
        await expect(
            service().sendTest(
                ctx(),
                user,
                "INVOICE",
                "INVOICE_SENT",
                "user_x",
            ),
        ).rejects.toBeInstanceOf(NotFoundException);
        db.membership.findUnique.mockResolvedValueOnce({
            user: { email: "new@example.com", emailVerified: false },
        });
        await expect(
            service().sendTest(
                ctx(),
                user,
                "INVOICE",
                "INVOICE_SENT",
                "user_3",
            ),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(sarohSend).not.toHaveBeenCalled();
    });

    it("go to the sender by default, and naming themselves is the same", async () => {
        await service().sendTest(
            ctx(),
            user,
            "INVOICE",
            "INVOICE_SENT",
            "user_1",
        );
        expect(db.membership.findUnique).not.toHaveBeenCalled();
        expect(sarohSend).toHaveBeenCalledWith(
            "owner@example.com",
            expect.anything(),
            "INDIA",
        );
    });

    it("list verified members, the sender first, for comms:manage only", async () => {
        db.membership.findMany.mockResolvedValue([
            { user: { id: "user_2", name: "Asha", email: "asha@example.com" } },
            {
                user: {
                    id: "user_1",
                    name: "Owner",
                    email: "owner@example.com",
                },
            },
        ]);
        const out = await service().testAddresses(ctx());
        expect(out.map((a) => [a.userId, a.you])).toEqual([
            ["user_1", true],
            ["user_2", false],
        ]);
        expect(db.membership.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    organizationId: "org_1",
                    user: { emailVerified: true },
                },
            }),
        );
        await expect(
            service().testAddresses(ctx(["message:read"])),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("need comms:manage", async () => {
        await expect(
            service().sendTest(
                ctx(["message:read"]),
                user,
                "INVOICE",
                "INVOICE_SENT",
            ),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });
});
