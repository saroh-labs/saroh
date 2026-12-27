jest.mock("../../env", () => ({ declaredNodeEnv: "test", env: {} }));

jest.mock("@saroh/database", () => ({
    prisma: {
        message: { findFirst: jest.fn() },
        organization: {
            findUnique: jest
                .fn()
                .mockResolvedValue({ name: "Prana Yoga Studio" }),
        },
        site: { findFirst: jest.fn().mockResolvedValue(null) },
        emailStop: {
            findFirst: jest.fn().mockResolvedValue(null),
            createMany: jest.fn(),
            deleteMany: jest.fn(),
        },
    },
    runInOrgContext: jest.fn((_org: string, fn: () => unknown) => fn()),
}));

import { HttpException, NotFoundException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import { FixedWindowRateLimiter } from "../rate-limits/fixed-window";
import { emailStopSecret, stopToken } from "./email-stop";
import { EmailStopsService } from "./email-stops.service";

const findMessage = prisma.message.findFirst as jest.Mock;
const createMany = prisma.emailStop.createMany as jest.Mock;
const deleteMany = prisma.emailStop.deleteMany as jest.Mock;

const token = stopToken(emailStopSecret() ?? "", {
    organizationId: "org_1",
    messageId: "msg_1",
    kind: "BACK_IN_STOCK",
});

describe("EmailStopsService (DEC-305)", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        findMessage.mockResolvedValue({ toAddress: " Meera@Example.com " });
    });

    it("GET reads, and never changes anything", async () => {
        const service = new EmailStopsService(
            new FixedWindowRateLimiter(20, 60_000),
        );
        await expect(service.read(token)).resolves.toEqual({
            business: "Prana Yoga Studio",
            emails: "back-in-stock emails",
            stopped: false,
            theme: null,
        });
        expect(createMany).not.toHaveBeenCalled();
        expect(deleteMany).not.toHaveBeenCalled();
        // The message is read in the token's own business only.
        expect(findMessage).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    id: "msg_1",
                    organizationId: "org_1",
                    channel: "EMAIL",
                },
            }),
        );
    });

    it("POST stops this kind for the message's address; DELETE undoes it", async () => {
        const service = new EmailStopsService(
            new FixedWindowRateLimiter(20, 60_000),
        );
        await expect(service.stop(token)).resolves.toEqual({ stopped: true });
        expect(createMany).toHaveBeenCalledWith({
            data: [
                {
                    organizationId: "org_1",
                    address: "meera@example.com",
                    kind: "BACK_IN_STOCK",
                },
            ],
            skipDuplicates: true,
        });
        await expect(service.undo(token)).resolves.toEqual({ stopped: false });
        expect(deleteMany).toHaveBeenCalledWith({
            where: {
                organizationId: "org_1",
                address: {
                    in: expect.arrayContaining(["meera@example.com"]),
                },
                kind: "BACK_IN_STOCK",
            },
        });
    });

    it("a forged token is a 404 before any read", async () => {
        const service = new EmailStopsService(
            new FixedWindowRateLimiter(20, 60_000),
        );
        const forged = token.replace("org_1", "org_2");
        await expect(service.stop(forged)).rejects.toBeInstanceOf(
            NotFoundException,
        );
        expect(findMessage).not.toHaveBeenCalled();
        expect(createMany).not.toHaveBeenCalled();
    });

    it("a message that's gone is a 404", async () => {
        findMessage.mockResolvedValue(null);
        const service = new EmailStopsService(
            new FixedWindowRateLimiter(20, 60_000),
        );
        await expect(service.stop(token)).rejects.toBeInstanceOf(
            NotFoundException,
        );
        expect(createMany).not.toHaveBeenCalled();
    });

    it("limits hits on one link", async () => {
        const service = new EmailStopsService(
            new FixedWindowRateLimiter(1, 60_000),
        );
        await service.read(token);
        await expect(service.read(token)).rejects.toBeInstanceOf(HttpException);
    });
});
