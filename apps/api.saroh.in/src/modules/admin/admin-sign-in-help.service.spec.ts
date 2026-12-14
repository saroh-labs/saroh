jest.mock("@saroh/database", () => {
    const prisma = {
        user: {
            findFirst: jest.fn(async () => null),
            findUnique: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
        },
        $transaction: jest.fn(),
    };
    return { prisma };
});

jest.mock("../../common/email", () => ({
    sendSignInEmailChangedNotice: jest.fn(async () => undefined),
}));

import { NotFoundException } from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { SignInCodeSender } from "../../common/auth/sign-in-code-sender";
import type { PlatformAdminInfo } from "../../common/decorators/platform-admin-context.decorator";
import type { AdminAuditService } from "./admin-audit.service";
import { AdminSignInHelpService } from "./admin-sign-in-help.service";

const india: PlatformAdminInfo = {
    userId: "staff_1",
    platformAdminId: "pa_1",
    roles: ["SUPPORT"],
    permissions: [],
    viaBootstrap: false,
    edition: "INDIA",
};

beforeEach(() => jest.clearAllMocks());

describe("AdminSignInHelpService", () => {
    it("finds the person on the console's edition only", async () => {
        const audit = { write: jest.fn() };
        const codes = { send: jest.fn() };
        const service = new AdminSignInHelpService(
            audit as unknown as AdminAuditService,
            codes as unknown as SignInCodeSender,
        );
        const reason = "Asked by phone";

        // Nobody of India's has this id: every write is a 404.
        for (const attempt of [
            () => service.sendCode(india, "u1", reason),
            () => service.markVerified(india, "u1", reason),
            () =>
                service.changeEmail({
                    staff: india,
                    userId: "u1",
                    email: "new@example.com",
                    reason,
                }),
            () => service.confirmEmailChange(india, "u1", reason),
        ]) {
            await expect(attempt()).rejects.toBeInstanceOf(NotFoundException);
        }

        const calls = (prisma.user.findFirst as jest.Mock).mock
            .calls as unknown as [{ where: Record<string, unknown> }][];
        expect(calls).toHaveLength(4);
        for (const [args] of calls) {
            expect(args.where).toEqual({
                id: "u1",
                OR: [
                    {
                        memberships: {
                            some: { organization: { edition: "INDIA" } },
                        },
                    },
                    { memberships: { none: {} } },
                ],
            });
        }
        expect(prisma.user.findUnique).not.toHaveBeenCalled();
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(audit.write).not.toHaveBeenCalled();
        expect(codes.send).not.toHaveBeenCalled();
    });
});
