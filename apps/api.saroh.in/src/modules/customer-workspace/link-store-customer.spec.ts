import type { Prisma } from "@saroh/database";
import { linkPayingCustomer } from "@saroh/database";

import { bareIsIndianIn, contactsWithPhone } from "../orders/walk-in-customer";
import { linkStoreCustomer } from "./link-store-customer";
import { contactHoldingEmail } from "./same-email-link";

/**
 * DEC-316's order: email, else exactly one phone match, else a new
 * contact. Several phone matches link nobody; a placeholder email is no
 * email; a name is never looked at. The real queries are in
 * `link-store-customer.db.spec.ts`.
 */
jest.mock("@saroh/database", () => ({ linkPayingCustomer: jest.fn() }));
jest.mock("./same-email-link", () => ({ contactHoldingEmail: jest.fn() }));
jest.mock("../orders/walk-in-customer", () => ({
    contactsWithPhone: jest.fn(),
    bareIsIndianIn: jest.fn(),
}));

const byEmail = contactHoldingEmail as jest.Mock;
const byPhone = contactsWithPhone as jest.Mock;
const makeWithEmail = linkPayingCustomer as jest.Mock;

function fakeTx(customer: {
    email: string;
    phone: string | null;
    firstName?: string;
}) {
    const links: unknown[] = [];
    const tx = {
        customerIdentityLink: {
            findFirst: jest.fn().mockResolvedValue(null),
            createMany: jest.fn(({ data }) => {
                links.push(...data);
                return { count: 1 };
            }),
            create: jest.fn(({ data }) => {
                links.push(data);
                return { id: "link_new" };
            }),
        },
        customer: {
            findFirst: jest.fn().mockResolvedValue({
                firstName: "Asha",
                lastName: "Rao",
                ...customer,
            }),
        },
        contact: {
            create: jest.fn().mockResolvedValue({ id: "contact_new" }),
        },
    };
    return { tx: tx as unknown as Prisma.TransactionClient, links, raw: tx };
}

const input = {
    organizationId: "org_1",
    customerId: "cust_1",
    reason: "PAYMENT" as const,
};

describe("linkStoreCustomer (DEC-316)", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        (bareIsIndianIn as jest.Mock).mockResolvedValue(true);
    });

    it("links by email first, even when the phone matches someone else", async () => {
        byEmail.mockResolvedValue({ contactId: "c_email" });
        byPhone.mockResolvedValue([{ id: "c_phone", guarded: false }]);
        const { tx, links } = fakeTx({
            email: "asha@example.com",
            phone: "+919800000001",
        });

        await expect(linkStoreCustomer(tx, input)).resolves.toBe("email");
        expect(links).toEqual([
            expect.objectContaining({
                contactId: "c_email",
                matchedOn: "EMAIL",
                reason: "PAYMENT",
                linkedByUserId: null,
            }),
        ]);
        expect(byPhone).not.toHaveBeenCalled();
    });

    it("links by phone when no contact holds the email and exactly one has the phone", async () => {
        byEmail.mockResolvedValue("none");
        byPhone.mockResolvedValue([{ id: "c_phone", guarded: false }]);
        const { tx, links } = fakeTx({
            email: "asha@example.com",
            phone: "98000 00001",
        });

        await expect(linkStoreCustomer(tx, input)).resolves.toBe("phone");
        expect(byPhone).toHaveBeenCalledWith(tx, "org_1", "9800000001", true);
        expect(links).toEqual([
            expect.objectContaining({
                contactId: "c_phone",
                matchedOn: "PHONE",
            }),
        ]);
    });

    it("links nobody when several contacts have the phone", async () => {
        byEmail.mockResolvedValue("none");
        byPhone.mockResolvedValue([
            { id: "c_1", guarded: false },
            { id: "c_2", guarded: false },
        ]);
        const { tx, links } = fakeTx({
            email: "asha@example.com",
            phone: "+919800000001",
        });

        await expect(linkStoreCustomer(tx, input)).resolves.toBe("several");
        expect(links).toEqual([]);
        expect(makeWithEmail).not.toHaveBeenCalled();
    });

    it("leaves a phone match for staff when a site account guards it", async () => {
        byEmail.mockResolvedValue("none");
        byPhone.mockResolvedValue([{ id: "c_1", guarded: true }]);
        const { tx, links } = fakeTx({
            email: "asha@example.com",
            phone: "+919800000001",
        });

        await expect(linkStoreCustomer(tx, input)).resolves.toBe("held");
        expect(links).toEqual([]);
    });

    it("leaves an email a site account guards for staff, without trying the phone", async () => {
        byEmail.mockResolvedValue("held");
        const { tx } = fakeTx({
            email: "asha@example.com",
            phone: "+919800000001",
        });

        await expect(linkStoreCustomer(tx, input)).resolves.toBe("held");
        expect(byPhone).not.toHaveBeenCalled();
    });

    it("makes a new contact by email when nothing matches", async () => {
        byEmail.mockResolvedValue("none");
        byPhone.mockResolvedValue([]);
        makeWithEmail.mockResolvedValue("made");
        const { tx } = fakeTx({
            email: "asha@example.com",
            phone: "+919800000001",
        });

        await expect(linkStoreCustomer(tx, input)).resolves.toBe("made");
        expect(makeWithEmail).toHaveBeenCalledWith(
            tx,
            input,
            expect.any(Function),
        );
    });

    it("treats a placeholder email as none: a phone-only customer gets a phone contact", async () => {
        byPhone.mockResolvedValue([]);
        const { tx, links, raw } = fakeTx({
            email: "phone+abc@phone.invalid",
            phone: "+919800000001",
        });

        await expect(linkStoreCustomer(tx, input)).resolves.toBe("made");
        expect(byEmail).not.toHaveBeenCalled();
        expect(raw.contact.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    email: expect.stringMatching(/@phone\.invalid$/),
                    phone: "+919800000001",
                    firstName: "Asha",
                }),
            }),
        );
        expect(links).toEqual([
            expect.objectContaining({ contactId: "contact_new" }),
        ]);
        expect(links[0]).not.toHaveProperty("matchedOn");
    });

    it("never matches on a name: no email and no phone links nobody", async () => {
        const { tx, links } = fakeTx({
            email: "removed+x@removed.invalid",
            phone: null,
            firstName: "Asha",
        });

        await expect(linkStoreCustomer(tx, input)).resolves.toBe("skipped");
        expect(byEmail).not.toHaveBeenCalled();
        expect(byPhone).not.toHaveBeenCalled();
        expect(links).toEqual([]);
    });

    it("does nothing for a customer already linked", async () => {
        const { tx, raw } = fakeTx({ email: "a@example.com", phone: null });
        raw.customerIdentityLink.findFirst.mockResolvedValue({ id: "l" });

        await expect(linkStoreCustomer(tx, input)).resolves.toBe(
            "already-linked",
        );
        expect(raw.customer.findFirst).not.toHaveBeenCalled();
    });
});
