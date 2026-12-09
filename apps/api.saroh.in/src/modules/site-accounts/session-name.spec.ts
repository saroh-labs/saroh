const updateMany = jest.fn();
const countContacts = jest.fn();
const findAccount = jest.fn();
jest.mock("@saroh/database", () => ({
    prisma: {
        contact: {
            updateMany: (...a: unknown[]) => updateMany(...a) as unknown,
            count: (...a: unknown[]) => countContacts(...a) as unknown,
        },
        customerAccount: {
            findFirstOrThrow: (...a: unknown[]) => findAccount(...a) as unknown,
        },
    },
}));

import { NotFoundException } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import { AccountAreaGuard } from "./account-area";
import type { CustomerContext } from "./customer-context.decorator";
import { CustomerSessionGuard } from "./customer-session.guard";
import { SessionNameDto, WaitlistSessionDto } from "./dto";
import { SessionsController } from "./sessions.controller";
import { SessionsService } from "./sessions.service";

/**
 * The name asked once after a first sign-in: `PATCH
 * public/site-accounts/me/name`, without a database.
 */
const CUSTOMER: CustomerContext = {
    organizationId: "org_kavi",
    siteId: "site_kavi",
    accountId: "acc_1",
    contactId: "contact_1",
    sessionId: "session_1",
};

async function problems(body: unknown) {
    const dto = plainToInstance(SessionNameDto, body);
    return { dto, errors: await validate(dto) };
}

describe("the name after a first sign-in", () => {
    beforeEach(() => {
        updateMany.mockReset().mockResolvedValue({ count: 1 });
        countContacts.mockReset().mockResolvedValue(1);
        findAccount.mockReset().mockResolvedValue({
            email: "asha@example.com",
            phoneE164: null,
            contact: { firstName: "Asha", lastName: "Rao Iyer", phone: null },
        });
    });

    it("saves the first word and the rest on the session's own contact", async () => {
        const customer = await new SessionsService().saveName(
            CUSTOMER,
            "Asha  Rao Iyer",
        );
        expect(updateMany).toHaveBeenCalledWith({
            where: expect.objectContaining({
                id: "contact_1",
                organizationId: "org_kavi",
            }) as unknown,
            data: { firstName: "Asha", lastName: "Rao Iyer" },
        });
        expect(customer).toEqual({
            email: "asha@example.com",
            signInPhone: null,
            name: "Asha Rao Iyer",
            phone: null,
        });
    });

    it("keeps one word as the first name alone", async () => {
        await new SessionsService().saveName(CUSTOMER, "Asha");
        expect(updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                data: { firstName: "Asha", lastName: null },
            }),
        );
    });

    it("is a 404 when the contact isn't in the session's business", async () => {
        updateMany.mockResolvedValue({ count: 0 });
        countContacts.mockResolvedValue(0);
        await expect(
            new SessionsService().saveName(CUSTOMER, "Asha"),
        ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("never renames a contact that already has a name", async () => {
        updateMany.mockResolvedValue({ count: 0 });
        await new SessionsService().saveName(CUSTOMER, "Someone Else");
        const where = (
            updateMany.mock.calls[0] as [{ where: { AND: unknown[] } }]
        )[0].where;
        expect(where.AND).toHaveLength(2);
    });

    it("refuses an empty, blank or too long name, in the sheet's words", async () => {
        for (const name of ["", "   ", undefined, 42]) {
            expect((await problems({ name })).errors).toHaveLength(1);
        }
        const blank = await problems({ name: "  " });
        expect(blank.errors[0]?.constraints?.minLength).toBe("Enter your name");
        expect((await problems({ name: "a".repeat(129) })).errors).toHaveLength(
            1,
        );
        const ok = await problems({ name: `  ${"a".repeat(128)} ` });
        expect(ok.errors).toEqual([]);
        expect(ok.dto.name).toHaveLength(128);
    });

    it("takes no contact from the body: the route passes only the session and the name", async () => {
        const saveName = jest.fn().mockResolvedValue({});
        const controller = new SessionsController({
            saveName,
        } as unknown as SessionsService);
        const dto = plainToInstance(SessionNameDto, {
            name: "Asha",
            contactId: "contact_other",
            organizationId: "org_other",
        });
        await controller.saveName(CUSTOMER, dto);
        expect(saveName).toHaveBeenCalledWith(CUSTOMER, "Asha");
    });

    it("works with the account area off: a customer session is its only guard", () => {
        const guards = Reflect.getMetadata(
            "__guards__",
            SessionsController,
        ) as unknown[];
        expect(guards).toEqual([CustomerSessionGuard]);
        expect(guards).not.toContain(AccountAreaGuard);
        expect(
            Reflect.getMetadata("path", SessionsController.prototype.saveName),
        ).toBe("me/name");
    });
});

describe("the waitlist's typed name", () => {
    const session = { serviceId: "svc_1", startAt: "2026-12-20T10:00:00.000Z" };

    it("is optional, trimmed, and at most 128 characters", async () => {
        const none = plainToInstance(WaitlistSessionDto, session);
        expect(await validate(none)).toEqual([]);
        const named = plainToInstance(WaitlistSessionDto, {
            ...session,
            bookerName: "  Asha Rao ",
        });
        expect(await validate(named)).toEqual([]);
        expect(named.bookerName).toBe("Asha Rao");
        const long = plainToInstance(WaitlistSessionDto, {
            ...session,
            bookerName: "a".repeat(129),
        });
        expect((await validate(long)).map((e) => e.property)).toEqual([
            "bookerName",
        ]);
    });
});
