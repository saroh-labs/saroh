/**
 * Account ↔ contact linking and "This isn't them" against a real Postgres
 * (round-2 plan A, A4; DEC-049). Who a first sign-in becomes, what staff see
 * on Customer Detail, the pair C2's suggestions show, and what unlinking
 * moves, clears and remembers. Runs in the integration project
 * (TEST_DATABASE_URL). The sign-in route around `linkOrCreate` (the P2002
 * retry, the merged and blocked answers over HTTP) is A2's
 * `sign-in.controller.db.spec.ts`.
 */
import { randomBytes } from "node:crypto";

import {
    ConflictException,
    ForbiddenException,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import type { ModuleAvailabilityService } from "../capabilities/module-availability.service";
import { isReservedContactEmail } from "../contacts/contact-email";
import { ContactsService } from "../contacts/contacts.service";
import { CustomerDetailService } from "../customer-workspace/customer-detail.service";
import { CustomerWorkspaceService } from "../customer-workspace/customer-workspace.service";
import { AccountLinkingService } from "./account-linking.service";
import { AccountUnlinkService } from "./account-unlink.service";
import { CustomerAccountRepository } from "./customer-account.repository";
import type { UnlinkMover } from "./unlink-plan";

const tag = `${process.pid}-${Date.now()}`;
let seq = 0;
const next = () => `${tag}-${++seq}`;
const email = () => `person-${next()}@example.in`;

const availability = {
    listViews: jest.fn().mockResolvedValue(
        ["CRM", "COMMERCE", "APPOINTMENTS", "PAYMENTS"].map((key) => ({
            key,
            readiness: "ACTIVE",
        })),
    ),
} as unknown as ModuleAvailabilityService;

const repo = new CustomerAccountRepository();
const linking = new AccountLinkingService(repo);
const unlinking = new AccountUnlinkService();
const details = new CustomerDetailService(availability);
const workspace = new CustomerWorkspaceService(availability);

let ownerId = "";

async function business(): Promise<{
    ctx: OrganizationContext;
    siteId: string;
}> {
    const org = await prisma.organization.create({
        data: { name: "Kavi Dental", slug: `a4-${next()}` },
    });
    const site = await prisma.site.create({
        data: {
            organizationId: org.id,
            name: "Kavi",
            slug: `a4-site-${next()}`,
        },
    });
    return {
        ctx: { organizationId: org.id, userId: ownerId, role: "OWNER" },
        siteId: site.id,
    };
}

function signIn(organizationId: string, who: string, now = new Date()) {
    return prisma.$transaction((tx) =>
        linking.linkOrCreate(tx, organizationId, who, now),
    );
}

async function signedIn(organizationId: string, who: string, now?: Date) {
    const identity = await signIn(organizationId, who, now);
    if (identity.kind !== "signed-in") throw new Error(identity.kind);
    return identity.account;
}

function session(organizationId: string, accountId: string, siteId: string) {
    return prisma.customerSession.create({
        data: {
            organizationId,
            accountId,
            siteId,
            tokenHash: randomBytes(32).toString("hex"),
            expiresAt: new Date(Date.now() + 86_400_000),
        },
    });
}

async function contactSuggestions(ctx: OrganizationContext, contactId: string) {
    const all = await workspace.suggestLinks(ctx, contactId, {
        includeContacts: true,
    });
    return all
        .filter((s) => s.kind === "contact")
        .map((s) => ("contactId" in s ? s.contactId : null));
}

beforeAll(async () => {
    ownerId = (
        await prisma.user.create({
            data: { email: `a4-owner-${tag}@example.com` },
        })
    ).id;
});

describe("who a first sign-in is (DEC-049, as DEC-319 amends it)", () => {
    it("links to Farah when her email is verified, restamps it, and shows the badge", async () => {
        const { ctx } = await business();
        const who = email();
        const earlier = new Date("2026-09-01T00:00:00Z");
        const farah = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: who,
                firstName: "Farah",
                emailVerifiedAt: earlier,
                emailVerifiedVia: "BOOKING_CONFIRMATION",
            },
        });
        const now = new Date("2026-09-27T09:00:00Z");

        const account = await signedIn(ctx.organizationId, who, now);

        expect(account.contactId).toBe(farah.id);
        const after = await prisma.contact.findUniqueOrThrow({
            where: { id: farah.id },
        });
        expect(after.emailVerifiedAt).toEqual(now);
        expect(after.emailVerifiedVia).toBe("SIGN_IN_CODE");

        const detail = await details.detail(ctx, farah.id);
        expect(detail.siteAccount).toEqual(
            expect.objectContaining({
                email: who,
                status: "ACTIVE",
                canUnlink: true,
            }),
        );
        expect(detail.contact.name).toBe("Farah");
    });

    it("makes a new contact with the real email, stamped verified, when nobody holds it", async () => {
        const { ctx } = await business();
        const who = email();

        const identity = await signIn(ctx.organizationId, who);
        if (identity.kind !== "signed-in") throw new Error(identity.kind);
        const account = identity.account;
        // A new customer: nobody was found.
        expect(identity.found).toBeUndefined();

        const contact = await prisma.contact.findUniqueOrThrow({
            where: { id: account.contactId },
        });
        expect(contact.email).toBe(who);
        expect(contact.source).toBe("site-account");
        expect(contact.emailVerifiedVia).toBe("SIGN_IN_CODE");
        expect(contact.emailVerifiedAt).not.toBeNull();
        const detail = await details.detail(ctx, contact.id);
        expect(detail.siteAccount?.email).toBe(who);
        // The sign-in made this record: there is nobody to part it from.
        expect(detail.siteAccount?.canUnlink).toBe(false);
    });

    it("links to Farah though her email was only typed: the code just proved it (DEC-319)", async () => {
        const { ctx } = await business();
        const who = email();
        const farah = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: who,
                firstName: "Farah",
            },
        });
        const now = new Date("2026-12-22T09:00:00Z");

        const identity = await signIn(ctx.organizationId, who, now);

        if (identity.kind !== "signed-in") throw new Error(identity.kind);
        expect(identity.account.contactId).toBe(farah.id);
        // No membership: the site says it found her details.
        expect(identity.found).toBe("details");
        const after = await prisma.contact.findUniqueOrThrow({
            where: { id: farah.id },
        });
        expect(after.emailVerifiedAt).toEqual(now);
        expect(after.emailVerifiedVia).toBe("SIGN_IN_CODE");
        expect(
            await prisma.contact.count({
                where: { organizationId: ctx.organizationId },
            }),
        ).toBe(1);

        // The next sign-in is an ordinary one: nothing is "found" again.
        const again = await signIn(ctx.organizationId, who);
        expect(again).toEqual(
            expect.not.objectContaining({ found: expect.anything() }),
        );
    });

    it("makes a separate contact when the one holding the email already has an account under another email", async () => {
        const { ctx } = await business();
        const who = email();
        const farah = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: who,
                emailVerifiedAt: new Date(),
                emailVerifiedVia: "SIGN_IN_CODE",
            },
        });
        await repo.create({
            organizationId: ctx.organizationId,
            contactId: farah.id,
            email: email(),
            verifiedAt: new Date(),
        });

        const account = await signedIn(ctx.organizationId, who);

        expect(account.contactId).not.toBe(farah.id);
        const accounts = await prisma.customerAccount.count({
            where: { contactId: farah.id },
        });
        expect(accounts).toBe(1); // never joined by matching
        expect(await contactSuggestions(ctx, account.contactId)).toContain(
            farah.id,
        );
    });

    it("answers a merge-retired email with the survivor, masked, and makes nothing", async () => {
        const { ctx } = await business();
        const survivorEmail = `farah-${next()}@example.in`;
        const retiredEmail = email();
        const a = await prisma.contact.create({
            data: { organizationId: ctx.organizationId, email: survivorEmail },
        });
        const b = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: `merged+x${next()}@removed.invalid`,
            },
        });
        const survivor = await repo.create({
            organizationId: ctx.organizationId,
            contactId: a.id,
            email: survivorEmail,
            verifiedAt: new Date(),
        });
        const retired = await repo.create({
            organizationId: ctx.organizationId,
            contactId: b.id,
            email: retiredEmail,
            verifiedAt: new Date(),
        });
        await prisma.customerAccount.update({
            where: { id: retired.id },
            data: { status: "MERGED", mergedIntoId: survivor.id },
        });
        const contactsBefore = await prisma.contact.count({
            where: { organizationId: ctx.organizationId },
        });

        const identity = await signIn(ctx.organizationId, retiredEmail);

        expect(identity).toEqual({
            kind: "merged",
            maskedEmail: `f…@example.in`,
        });
        expect(
            await prisma.contact.count({
                where: { organizationId: ctx.organizationId },
            }),
        ).toBe(contactsBefore);
    });

    it("opens nothing for a blocked account", async () => {
        const { ctx } = await business();
        const who = email();
        const account = await signedIn(ctx.organizationId, who);
        await prisma.customerAccount.update({
            where: { id: account.id },
            data: { status: "BLOCKED" },
        });

        expect(await signIn(ctx.organizationId, who)).toEqual({
            kind: "blocked",
        });
    });
});

describe("linking on sign-in (DEC-319)", () => {
    const phone = () =>
        `+9198${String(Date.now() % 100_000).padStart(5, "0")}${String(++seq % 1000).padStart(3, "0")}`;

    function signInWithPhone(
        organizationId: string,
        who: string,
        provedPhone: string | null,
    ) {
        return prisma.$transaction(async (tx) => {
            const identity = await linking.linkOrCreate(
                tx,
                organizationId,
                who,
                new Date(),
                provedPhone,
            );
            if (identity.kind !== "signed-in") throw new Error(identity.kind);
            // As the sign-in route does, in the same transaction.
            if (provedPhone) {
                await linking.addPhone(
                    tx,
                    organizationId,
                    identity.account.id,
                    provedPhone,
                    new Date(),
                );
            }
            return identity;
        });
    }

    const notices = (organizationId: string) =>
        prisma.notification.findMany({
            where: { organizationId, type: "customer.same-person" },
        });

    it("says it found a membership when the linked customer is on one", async () => {
        const { ctx } = await business();
        const who = email();
        const farah = await prisma.contact.create({
            data: { organizationId: ctx.organizationId, email: who },
        });
        const plan = await prisma.subscriptionPlan.create({
            data: {
                organizationId: ctx.organizationId,
                name: "Open gym",
                price: "1200",
                currency: "INR",
                interval: "MONTH",
            },
        });
        const start = new Date("2026-12-01T00:00:00Z");
        await prisma.customerSubscription.create({
            data: {
                organizationId: ctx.organizationId,
                contactId: farah.id,
                planId: plan.id,
                price: "1200",
                currency: "INR",
                interval: "MONTH",
                timezone: "Asia/Kolkata",
                anchorAt: start,
                currentPeriodStart: start,
                currentPeriodEnd: new Date("2027-01-01T00:00:00Z"),
            },
        });

        const identity = await signIn(ctx.organizationId, who);

        expect(identity).toEqual(
            expect.objectContaining({ kind: "signed-in", found: "membership" }),
        );
    });

    it("links by the phone they proved when no customer has the email, and exactly one has the phone", async () => {
        const { ctx } = await business();
        const number = phone();
        const farah = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: email(),
                firstName: "Farah",
                // As the desk typed it: no +91.
                phone: number.slice(3),
                phoneTrusted: true,
            },
        });
        const who = email();

        const identity = await signInWithPhone(ctx.organizationId, who, number);

        expect(identity.account.contactId).toBe(farah.id);
        expect(identity.found).toBe("details");
        const account = await prisma.customerAccount.findUniqueOrThrow({
            where: { id: identity.account.id },
        });
        expect(account.email).toBe(who);
        expect(account.phoneE164).toBe(number);
        expect(account.phoneVerifiedAt).not.toBeNull();
        // Her own email, typed by the desk, is left as it was.
        const after = await prisma.contact.findUniqueOrThrow({
            where: { id: farah.id },
        });
        expect(after.email).toBe(farah.email);
        expect(await notices(ctx.organizationId)).toEqual([]);
    });

    it("never links by a phone nobody proved: a typed number finds nobody", async () => {
        const { ctx } = await business();
        const number = phone();
        const farah = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: email(),
                phone: number,
            },
        });

        // No proof came with the sign-in (a forged or stale one reads as
        // none, `phone-proof.ts`).
        const identity = await signInWithPhone(
            ctx.organizationId,
            email(),
            null,
        );

        expect(identity.account.contactId).not.toBe(farah.id);
        expect(identity.found).toBeUndefined();
        expect(
            await prisma.customerAccount.count({
                where: { contactId: farah.id },
            }),
        ).toBe(0);
    });

    it("links nobody when two customers have the phone, and tells staff once", async () => {
        const { ctx } = await business();
        const number = phone();
        const [first] = await Promise.all(
            [0, 1].map((n) =>
                prisma.contact.create({
                    data: {
                        organizationId: ctx.organizationId,
                        email: email(),
                        phone: number,
                        createdAt: new Date(2026, 0, 1 + n),
                    },
                }),
            ),
        );

        const identity = await signInWithPhone(
            ctx.organizationId,
            email(),
            number,
        );

        const mine = await prisma.contact.findUniqueOrThrow({
            where: { id: identity.account.contactId },
        });
        expect(mine.source).toBe("site-account");
        expect(identity.found).toBeUndefined();
        const told = await notices(ctx.organizationId);
        expect(told).toHaveLength(1);
        expect(told[0]).toEqual(
            expect.objectContaining({
                contactId: first.id,
                userId: null,
                title: "Two customers may be the same person",
            }),
        );
        // Masked: the last four digits, never the number.
        expect(told[0].body).toContain(`ending ${number.slice(-4)}`);
        expect(told[0].body).not.toContain(number);
    });

    it("links nobody when two customers hold the email, and tells staff", async () => {
        const { ctx } = await business();
        const who = email();
        const older = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: who,
                createdAt: new Date(2026, 0, 1),
            },
        });
        const other = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                // The same mailbox, typed with a capital.
                email: who.replace("person", "Person"),
            },
        });

        const account = await signedIn(ctx.organizationId, who);

        expect([older.id, other.id]).not.toContain(account.contactId);
        const told = await notices(ctx.organizationId);
        expect(told.map((n) => n.contactId)).toEqual([older.id]);
        expect(told[0].body).not.toContain(who);
    });

    it("never links across businesses: another business's customer with the same email and phone is not found", async () => {
        const { ctx: theirs } = await business();
        const { ctx: mine } = await business();
        const who = email();
        const number = phone();
        const farah = await prisma.contact.create({
            data: {
                organizationId: theirs.organizationId,
                email: who,
                phone: number,
            },
        });

        const identity = await signInWithPhone(
            mine.organizationId,
            who,
            number,
        );

        expect(identity.found).toBeUndefined();
        const made = await prisma.contact.findUniqueOrThrow({
            where: { id: identity.account.contactId },
        });
        expect(made.organizationId).toBe(mine.organizationId);
        expect(made.id).not.toBe(farah.id);
        expect(
            await prisma.customerAccount.count({
                where: { contactId: farah.id },
            }),
        ).toBe(0);
        expect(await notices(theirs.organizationId)).toEqual([]);
    });

    it("keeps a pair staff split apart, whatever the code proves", async () => {
        const { ctx } = await business();
        const who = email();
        const farah = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: who,
                firstName: "Farah",
            },
        });
        await signedIn(ctx.organizationId, who);
        await unlinking.unlink(ctx, farah.id);
        // The moved account is later removed, freeing its email.
        await prisma.customerAccount.updateMany({
            where: { organizationId: ctx.organizationId, email: who },
            data: { status: "REMOVED" },
        });

        const again = await signedIn(ctx.organizationId, who);

        expect(again.contactId).not.toBe(farah.id);
    });

    it("signs up by phone alone onto the one customer with that phone", async () => {
        const { ctx } = await business();
        const number = phone();
        const farah = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: email(),
                phone: number,
                phoneTrusted: true,
            },
        });

        const identity = await prisma.$transaction((tx) =>
            linking.linkOrCreateByPhone(
                tx,
                ctx.organizationId,
                number,
                new Date(),
            ),
        );

        expect(identity).toEqual(
            expect.objectContaining({ kind: "signed-in", found: "details" }),
        );
        if (identity.kind !== "signed-in") throw new Error(identity.kind);
        expect(identity.account.contactId).toBe(farah.id);
    });

    it("links nobody on a phone a visitor only typed, by email with a proved phone or by phone alone, and tells staff once", async () => {
        const { ctx } = await business();
        const number = phone();
        // As a guest booking, a checkout or a form leaves it (the default).
        const farah = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: email(),
                firstName: "Farah",
                phone: number,
            },
        });
        expect(farah.phoneTrusted).toBe(false);

        const identity = await signInWithPhone(
            ctx.organizationId,
            email(),
            number,
        );
        expect(identity.account.contactId).not.toBe(farah.id);
        expect(identity.found).toBeUndefined();

        const { ctx: other } = await business();
        const typed = await prisma.contact.create({
            data: {
                organizationId: other.organizationId,
                email: email(),
                phone: number,
            },
        });
        const alone = await prisma.$transaction((tx) =>
            linking.linkOrCreateByPhone(
                tx,
                other.organizationId,
                number,
                new Date(),
            ),
        );
        if (alone.kind !== "signed-in") throw new Error(alone.kind);
        expect(alone.account.contactId).not.toBe(typed.id);
        expect(alone.found).toBeUndefined();

        for (const [org, id] of [
            [ctx.organizationId, farah.id],
            [other.organizationId, typed.id],
        ]) {
            const told = await notices(org);
            expect(told.map((n) => n.contactId)).toEqual([id]);
            expect(told[0].body).toContain("only typed");
            expect(told[0].body).not.toContain(number);
            expect(
                await prisma.customerAccount.count({
                    where: { contactId: id },
                }),
            ).toBe(0);
        }
    });

    it("links on a phone the team typed: adding a customer and editing one both trust it", async () => {
        const { ctx } = await business();
        const contacts = new ContactsService();
        const added = await contacts.create(ctx, {
            email: email(),
            phone: phone(),
        });
        expect(added.phoneTrusted).toBe(true);
        // A phone a guest typed, then corrected by the team.
        const typed = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: email(),
                phone: "98450 00000",
            },
        });
        const number = phone();
        const edited = await contacts.update(ctx, typed.id, { phone: number });
        expect(edited.phoneTrusted).toBe(true);
        // A save that leaves the phone as it was proves nothing new.
        const other = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: email(),
                phone: "98450 00001",
            },
        });
        const renamed = await contacts.update(ctx, other.id, {
            firstName: "Asha",
            phone: "98450 00001",
        });
        expect(renamed.phoneTrusted).toBe(false);

        const identity = await prisma.$transaction((tx) =>
            linking.linkOrCreateByPhone(
                tx,
                ctx.organizationId,
                number,
                new Date(),
            ),
        );
        if (identity.kind !== "signed-in") throw new Error(identity.kind);
        expect(identity.account.contactId).toBe(typed.id);
    });

    it("links on a phone its own code proved: the contact a phone sign-up made, found again", async () => {
        const { ctx } = await business();
        const number = phone();
        const byPhone = () =>
            prisma.$transaction((tx) =>
                linking.linkOrCreateByPhone(
                    tx,
                    ctx.organizationId,
                    number,
                    new Date(),
                ),
            );
        const first = await byPhone();
        if (first.kind !== "signed-in") throw new Error(first.kind);
        const made = await prisma.contact.findUniqueOrThrow({
            where: { id: first.account.contactId },
        });
        expect(made).toMatchObject({ phone: number, phoneTrusted: true });
        // Their account is removed; the customer stays, and is found again.
        await prisma.customerAccount.update({
            where: { id: first.account.id },
            data: { status: "REMOVED" },
        });

        const again = await byPhone();
        if (again.kind !== "signed-in") throw new Error(again.kind);
        expect(again.account.contactId).toBe(made.id);
        expect(again.found).toBe("details");
    });

    it("a phone typed in their own details is trusted once their account proves it", async () => {
        const { ctx } = await business();
        const number = phone();
        const account = await signedIn(ctx.organizationId, email());
        await prisma.contact.update({
            where: { id: account.contactId },
            data: { phone: number.slice(3) },
        });
        await prisma.$transaction((tx) =>
            linking.addPhone(
                tx,
                ctx.organizationId,
                account.id,
                number,
                new Date(),
            ),
        );
        await expect(
            prisma.contact.findUniqueOrThrow({
                where: { id: account.contactId },
                select: { phoneTrusted: true },
            }),
        ).resolves.toEqual({ phoneTrusted: true });
    });

    it("outside India a number with no country code is never read as Indian (security review)", async () => {
        const { ctx } = await business();
        await prisma.organization.update({
            where: { id: ctx.organizationId },
            data: { edition: "GLOBAL" },
        });
        const number = phone();
        // Ten digits with no code: some other country's number here.
        const bare = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: email(),
                phone: number.slice(3),
                phoneTrusted: true,
            },
        });
        const byPhone = () =>
            prisma.$transaction((tx) =>
                linking.linkOrCreateByPhone(
                    tx,
                    ctx.organizationId,
                    number,
                    new Date(),
                ),
            );
        const first = await byPhone();
        if (first.kind !== "signed-in") throw new Error(first.kind);
        expect(first.account.contactId).not.toBe(bare.id);
        expect(first.found).toBeUndefined();

        // Written with its code, it is the same number.
        await prisma.customerAccount.update({
            where: { id: first.account.id },
            data: { status: "REMOVED" },
        });
        await prisma.contact.delete({ where: { id: first.account.contactId } });
        const coded = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: email(),
                phone: `+91 ${number.slice(3, 8)} ${number.slice(8)}`,
                phoneTrusted: true,
            },
        });
        const second = await byPhone();
        if (second.kind !== "signed-in") throw new Error(second.kind);
        expect(second.account.contactId).toBe(coded.id);
    });

    it("never merges: an account that proves a phone later stays on its own contact, and staff are told", async () => {
        const { ctx } = await business();
        const number = phone();
        const farah = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: email(),
                phone: number,
            },
        });
        const account = await signedIn(ctx.organizationId, email());

        await prisma.$transaction((tx) =>
            linking.addPhone(
                tx,
                ctx.organizationId,
                account.id,
                number,
                new Date(),
            ),
        );

        const after = await prisma.customerAccount.findUniqueOrThrow({
            where: { id: account.id },
        });
        expect(after.contactId).toBe(account.contactId);
        expect(after.phoneE164).toBe(number);
        expect(
            (await notices(ctx.organizationId)).map((n) => n.contactId),
        ).toEqual([farah.id]);
    });
});

describe("This isn't them (A4)", () => {
    async function linkedFarah() {
        const { ctx, siteId } = await business();
        const who = email();
        const farah = await prisma.contact.create({
            data: {
                organizationId: ctx.organizationId,
                email: who,
                firstName: "Farah",
                emailVerifiedAt: new Date(),
                emailVerifiedVia: "BOOKING_CONFIRMATION",
            },
        });
        const account = await signedIn(ctx.organizationId, who);
        expect(account.contactId).toBe(farah.id);
        return { ctx, siteId, who, farah, account };
    }

    it("previews the account's email and says nothing moves yet", async () => {
        const { ctx, who, farah } = await linkedFarah();

        expect(await unlinking.preview(ctx, farah.id)).toEqual({
            email: who,
            phone: null,
            moves: [],
            sentence:
                "Nothing they did online is on this record, so everything here stays.",
        });
    });

    it("moves the account to a new separate contact, ends its sessions, clears Farah's stamp and never pairs them again", async () => {
        const { ctx, siteId, who, farah, account } = await linkedFarah();
        const live = await session(ctx.organizationId, account.id, siteId);
        const now = new Date("2026-09-27T12:00:00Z");

        const result = await unlinking.unlink(ctx, farah.id, now);

        const moved = await prisma.customerAccount.findUniqueOrThrow({
            where: { id: account.id },
            include: { contact: true },
        });
        expect(moved.contactId).toBe(result.contactId);
        expect(moved.contactId).not.toBe(farah.id);
        expect(moved.email).toBe(who);
        expect(moved.unlinkedFromContactId).toBe(farah.id);
        expect(moved.linkedAt).toEqual(now);
        expect(isReservedContactEmail(moved.contact.email)).toBe(true);
        expect(moved.contact.source).toBe("site-account");

        const s = await prisma.customerSession.findUniqueOrThrow({
            where: { id: live.id },
        });
        expect(s.revokedAt).toEqual(now);

        const after = await prisma.contact.findUniqueOrThrow({
            where: { id: farah.id },
        });
        expect(after.emailVerifiedAt).toBeNull();
        expect(after.emailVerifiedVia).toBeNull();
        expect(after.email).toBe(who);

        // Suggestions never pair the two again, from either side.
        expect(await contactSuggestions(ctx, result.contactId)).not.toContain(
            farah.id,
        );
        expect(await contactSuggestions(ctx, farah.id)).not.toContain(
            result.contactId,
        );

        // Farah's page loses the badge; the new contact shows the account.
        expect((await details.detail(ctx, farah.id)).siteAccount).toBeNull();
        const theirs = await details.detail(ctx, result.contactId);
        expect(theirs.contact.email).toBe(who);
        expect(theirs.siteAccount?.canUnlink).toBe(false);

        const audit = await prisma.auditEvent.findFirstOrThrow({
            where: {
                organizationId: ctx.organizationId,
                action: "customer.account.unlink",
            },
        });
        expect(audit).toEqual(
            expect.objectContaining({
                actorUserId: ownerId,
                targetId: farah.id,
                outcome: "SUCCESS",
            }),
        );
        expect(JSON.stringify(audit.metadata)).not.toContain(who);
    });

    it("signs the customer back in to the moved account, not Farah", async () => {
        const { ctx, who, farah } = await linkedFarah();
        const { contactId } = await unlinking.unlink(ctx, farah.id);

        const again = await signedIn(ctx.organizationId, who);

        expect(again.contactId).toBe(contactId);
    });

    it("moves what a mover names, in the same transaction, and names it in the preview", async () => {
        const { ctx, farah, account } = await linkedFarah();
        // Staff wrote one note before the link; "the customer" one after.
        await prisma.contactNote.create({
            data: {
                organizationId: ctx.organizationId,
                contactId: farah.id,
                body: "Staff note",
                createdAt: new Date(account.linkedAt.getTime() - 60_000),
            },
        });
        await prisma.contactNote.create({
            data: {
                organizationId: ctx.organizationId,
                contactId: farah.id,
                body: "Made online",
                createdAt: new Date(account.linkedAt.getTime() + 60_000),
            },
        });
        // A stand-in for A9's booking mover, over a table that exists today.
        const notes: UnlinkMover = {
            key: "notes",
            model: "ContactNote",
            noun: ["note", "notes"],
            count: (tx, s) =>
                tx.contactNote.count({
                    where: {
                        organizationId: s.organizationId,
                        contactId: s.fromContactId,
                        createdAt: { gte: s.since },
                    },
                }),
            move: async (tx, s) =>
                (
                    await tx.contactNote.updateMany({
                        where: {
                            organizationId: s.organizationId,
                            contactId: s.fromContactId,
                            createdAt: { gte: s.since },
                        },
                        data: { contactId: s.toContactId },
                    })
                ).count,
        };
        const withNotes = new AccountUnlinkService(prisma, [notes]);

        const preview = await withNotes.preview(ctx, farah.id);
        expect(preview.sentence).toBe(
            "1 note they made online move with them.",
        );
        const result = await withNotes.unlink(ctx, farah.id);

        expect(result.moves).toEqual([
            { key: "notes", count: 1, label: "1 note" },
        ]);
        const left = await prisma.contactNote.findMany({
            where: { contactId: farah.id },
        });
        expect(left.map((n) => n.body)).toEqual(["Staff note"]);
        const went = await prisma.contactNote.findMany({
            where: { contactId: result.contactId },
        });
        expect(went.map((n) => n.body)).toEqual(["Made online"]);
    });

    it("is a 404 from another business, and for a contact that doesn't sign in", async () => {
        const { farah } = await linkedFarah();
        const other = await business();

        await expect(
            unlinking.unlink(other.ctx, farah.id),
        ).rejects.toBeInstanceOf(NotFoundException);
        const plain = await prisma.contact.create({
            data: { organizationId: other.ctx.organizationId, email: email() },
        });
        await expect(
            unlinking.preview(other.ctx, plain.id),
        ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("refuses a Member, who can't edit customers (403)", async () => {
        const { ctx, farah } = await linkedFarah();

        await expect(
            unlinking.unlink({ ...ctx, role: "MEMBER" }, farah.id),
        ).rejects.toBeInstanceOf(ForbiddenException);
        const still = await prisma.customerAccount.findFirstOrThrow({
            where: { organizationId: ctx.organizationId },
        });
        expect(still.contactId).toBe(farah.id);
    });

    it("refuses on a contact the sign-in made for itself (409)", async () => {
        const { ctx } = await business();
        const account = await signedIn(ctx.organizationId, email());

        await expect(
            unlinking.unlink(ctx, account.contactId),
        ).rejects.toBeInstanceOf(ConflictException);
    });
});
