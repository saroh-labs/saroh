// ADR-012, DEC-303: who customer emails say they are from — the header,
// the defaults, what a change writes, and who may read or change it.
jest.mock("@saroh/database", () => ({
    prisma: {
        customerEmailSender: {
            findUnique: jest.fn(),
            upsert: jest.fn(),
            deleteMany: jest.fn(),
        },
        organization: { findUnique: jest.fn() },
        businessProfile: { findUnique: jest.fn() },
        communicationProvider: { findUnique: jest.fn() },
    },
}));

import {
    BadRequestException,
    ForbiddenException,
    ValidationPipe,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { validationPipeOptions } from "../../common/validation";
import type { OrgAction } from "../organizations/organization-actions";
import { CommunicationsService } from "./communications.service";
import { SetEmailSenderDto } from "./dto";
import { effectiveSender } from "./email-sender";
import { senderHeader } from "./providers/email.provider";

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>;

function ctx(actions: OrgAction[]): OrganizationContext {
    return {
        organizationId: "org_1",
        userId: "user_1",
        role: "MEMBER",
        roleKey: "MEMBER",
        actions: new Set(actions),
    } as OrganizationContext;
}

beforeEach(() => {
    jest.clearAllMocks();
    db.customerEmailSender.findUnique.mockResolvedValue(null);
    db.organization.findUnique.mockResolvedValue({ name: "Kavi Studio" });
    db.communicationProvider.findUnique.mockResolvedValue(null);
    db.businessProfile.findUnique.mockResolvedValue({
        contactEmail: "Owner@Example.com",
    });
});

describe("senderHeader", () => {
    it("quotes the name before the address", () => {
        expect(senderHeader("Kavi, Studio", "hi@example.com")).toBe(
            '"Kavi, Studio" <hi@example.com>',
        );
    });

    it("never lets a line break or a quote out of the name", () => {
        expect(
            senderHeader('Evil\r\nBcc: x@example.com "\\', "hi@example.com"),
        ).toBe('"Evil Bcc: x@example.com \\"\\\\" <hi@example.com>');
    });

    it("sends the address alone without a name, or as saved with one", () => {
        expect(senderHeader(null, "hi@example.com")).toBe("hi@example.com");
        expect(senderHeader(" \n ", "hi@example.com")).toBe("hi@example.com");
        expect(senderHeader("Kavi", "Shop <hi@example.com>")).toBe(
            "Shop <hi@example.com>",
        );
    });
});

describe("effectiveSender", () => {
    it("falls back to the business's cleaned name and contact email", () => {
        expect(
            effectiveSender(null, {
                name: 'Kavi "Yoga" www.example.com',
                contactEmail: "owner@example.com",
            }),
        ).toEqual({
            fromName: "Kavi Yoga",
            fromNameIsDefault: true,
            replyTo: "owner@example.com",
            replyToIsDefault: true,
        });
    });

    it("no reply-to when the contact email is not an email", () => {
        expect(
            effectiveSender(null, { name: "Kavi", contactEmail: "call us" })
                .replyTo,
        ).toBeNull();
    });

    it("the stored choices win", () => {
        expect(
            effectiveSender(
                { fromName: "Front desk", replyTo: "desk@example.com" },
                { name: "Kavi", contactEmail: "owner@example.com" },
            ),
        ).toEqual({
            fromName: "Front desk",
            fromNameIsDefault: false,
            replyTo: "desk@example.com",
            replyToIsDefault: false,
        });
    });
});

describe("CommunicationsService email sender", () => {
    const service = () => new CommunicationsService();

    it("reads with message:read, and says it can't be changed without comms:manage", async () => {
        await expect(
            service().emailSender(ctx(["message:read"])),
        ).resolves.toEqual({
            fromName: "Kavi Studio",
            fromNameIsDefault: true,
            replyTo: "owner@example.com",
            replyToIsDefault: true,
            fromAddress: null,
            canChange: false,
        });
        expect(db.organization.findUnique).toHaveBeenCalledWith({
            where: { id: "org_1" },
            select: { name: true },
        });
    });

    it("names the address a connected email service sends from, never one that doesn't send", async () => {
        db.communicationProvider.findUnique.mockResolvedValueOnce({
            fromAddress: "hello@example.com",
            status: "CONNECTED",
            channel: "EMAIL",
            provider: "RESEND",
        });
        const read = await service().emailSender(ctx(["message:read"]));
        expect(read.fromAddress).toBe("hello@example.com");
        db.communicationProvider.findUnique.mockResolvedValueOnce({
            fromAddress: "hello@example.com",
            status: "ERROR",
            channel: "EMAIL",
            provider: "RESEND",
        });
        const broken = await service().emailSender(ctx(["message:read"]));
        expect(broken.fromAddress).toBeNull();
    });

    it("refuses a read without message:read (403)", async () => {
        await expect(service().emailSender(ctx([]))).rejects.toBeInstanceOf(
            ForbiddenException,
        );
    });

    it("refuses a change without comms:manage (403), and writes nothing", async () => {
        await expect(
            service().setEmailSender(ctx(["message:read"]), {
                fromName: "X",
            }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(db.customerEmailSender.upsert).not.toHaveBeenCalled();
    });

    it("saves a cleaned name for the request's business, keeping the other field", async () => {
        db.customerEmailSender.findUnique.mockResolvedValueOnce({
            fromName: null,
            replyTo: "desk@example.com",
        });
        await service().setEmailSender(ctx(["comms:manage"]), {
            fromName: "Front <desk>",
        });
        expect(db.customerEmailSender.upsert).toHaveBeenCalledWith({
            where: { organizationId: "org_1" },
            create: {
                organizationId: "org_1",
                fromName: "Front desk",
                replyTo: "desk@example.com",
                updatedByUserId: "user_1",
            },
            update: {
                fromName: "Front desk",
                replyTo: "desk@example.com",
                updatedByUserId: "user_1",
            },
        });
    });

    it("both back to the default removes the row", async () => {
        await service().setEmailSender(ctx(["comms:manage"]), {
            fromName: null,
            replyTo: "",
        });
        expect(db.customerEmailSender.deleteMany).toHaveBeenCalledWith({
            where: { organizationId: "org_1" },
        });
        expect(db.customerEmailSender.upsert).not.toHaveBeenCalled();
    });

    it("refuses a name with nothing usable left (400)", async () => {
        await expect(
            service().setEmailSender(ctx(["comms:manage"]), {
                fromName: "<<>>",
            }),
        ).rejects.toBeInstanceOf(BadRequestException);
    });
});

describe("SetEmailSenderDto", () => {
    const pipe = new ValidationPipe(validationPipeOptions);
    const validate = (body: unknown) =>
        pipe.transform(body, { type: "body", metatype: SetEmailSenderDto });

    it("takes a name, an email, null or empty", async () => {
        await expect(
            validate({ fromName: "Kavi", replyTo: "desk@example.com" }),
        ).resolves.toBeDefined();
        await expect(
            validate({ fromName: null, replyTo: "" }),
        ).resolves.toBeDefined();
    });

    it("refuses a reply-to that isn't an email, and a long name", async () => {
        await expect(validate({ replyTo: "desk" })).rejects.toBeInstanceOf(
            BadRequestException,
        );
        await expect(
            validate({ fromName: "x".repeat(41) }),
        ).rejects.toBeInstanceOf(BadRequestException);
    });
});
