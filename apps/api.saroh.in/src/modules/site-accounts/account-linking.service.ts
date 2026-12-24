import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";
import type { CustomerAccount, Prisma } from "@saroh/database";

import {
    isReservedContactEmail,
    reservedAccountEmail,
    reservedPhoneEmail,
} from "../contacts/contact-email";
import { normalisePhone } from "../customer-workspace/duplicates";
import { resolveContact } from "../customer-workspace/resolve-contact";
import { noticeOf } from "../notifications/notice-target";
import { bareIsIndianIn, contactsWithPhone } from "../orders/walk-in-customer";
import { emitWebhook } from "../outbound-webhooks/emitter";
import {
    CustomerAccountRepository,
    LIVE_ACCOUNT_STATUSES,
    normaliseAccountEmail,
} from "./customer-account.repository";

/**
 * Who a verified sign-in is (DEC-049; round-2 plan A).
 *
 * A4 owns this file. A2 built `linkOrCreate`, the one call a verified code
 * needs; A4 reviewed it against the plan, stamps a verified link, and adds
 * the workspace badge and "This isn't them" (`account-unlink.service.ts`,
 * `unlink-plan.ts`). C9 routes the contact through `resolveContact`
 * (`resolveLinkTarget`, below).
 *
 * The rule, for an email `e` just proved by its code in one business
 * (DEC-319 amends DEC-049: the code is the proof, so the contact's own
 * stamp is no longer asked for):
 * - an ACTIVE account holds `e` → sign in to it;
 * - a MERGED account holds `e` → no session; the answer names the
 *   survivor's email, masked, and nothing is created;
 * - a BLOCKED account holds `e` → no session;
 * - no account, and exactly one contact holds `e`, with no live account →
 *   an account on that contact, at once, stamped verified; the answer
 *   says they were found (`found`);
 * - no account, no contact holds `e`, and the sign-in carries a phone
 *   proved by its own code that exactly one contact has, with no live
 *   account → an account on that contact (`found`), but only when the
 *   contact's phone is trusted (`Contact.phoneTrusted`: the team set it or
 *   a code proved it). One a visitor only typed, on a guest booking, a
 *   checkout or a form, links nobody: anyone can type their own number
 *   beside someone else's email (security review, 23 Dec);
 * - more than one contact holds `e`, or has the proved phone, or the one
 *   with the phone holds it untrusted → never a guess: a separate (or new)
 *   contact, and a notice for whoever may merge customers
 *   (`customer.same-person`);
 * - the one contact already has an account under another email, or staff
 *   said "This isn't them" of this pair → a separate contact with the
 *   reserved placeholder email. Staff see the pair in suggestions (C2);
 * - otherwise → a new contact with `e`, stamped verified by the code.
 *
 * Never on a name, never on an email or phone that was only typed, and
 * never a merge: an account that proves a phone after it has a contact of
 * its own (`addPhone`) is left where it is, and staff are told.
 *
 * A business whose customers may sign up by phone alone (DEC-196) makes a
 * phone-only account instead (`linkOrCreateByPhone`), on the one contact
 * with that phone when there is exactly one.
 *
 * The contact holding `e` is locked (`FOR UPDATE`) before deciding, so two
 * first sign-ins for one email cannot both link it. Two first sign-ins for
 * an email no contact holds race on the contact's unique email instead: the
 * loser's transaction fails with P2002 and the caller runs it again, when
 * it finds the winner's account.
 */
export type SignInIdentity =
    | {
          kind: "signed-in";
          account: CustomerAccount;
          /**
           * This sign-in linked them to a customer the business already
           * had (DEC-319): one with a membership now, or with only their
           * details. Absent for a new customer and for a later sign-in.
           */
          found?: FoundAs;
      }
    | { kind: "merged"; maskedEmail: string }
    | { kind: "blocked" };

/** "farah@example.in" → "f…@example.in": the first letter and the domain. */
export function maskEmail(email: string): string {
    const at = email.lastIndexOf("@");
    if (at < 1) return "…";
    return `${email[0]}…@${email.slice(at + 1)}`;
}

/** "+919845012345" → "the number ending 2345". */
export function maskPhone(phoneE164: string): string {
    return `the number ending ${phoneE164.replace(/\D/g, "").slice(-4)}`;
}

/**
 * How an account is named, masked, in a sentence: its email, or for a
 * phone-only account (DEC-196) its number.
 */
export function maskSignIn(account: {
    email: string | null;
    phoneE164?: string | null;
}): string {
    if (account.email) return maskEmail(account.email);
    return account.phoneE164 ? maskPhone(account.phoneE164) : "…";
}

export type FoundAs = "membership" | "details";

/** The staff notice for more than one match (DEC-319). */
export const SAME_PERSON_NOTICE = "customer.same-person" as const;

const MAX_MERGE_HOPS = 5;

/**
 * Every contact id `linkOrCreate` links an account to passes through here:
 * C9's `resolveContact` (`FOR SHARE`, one hop through `mergedIntoId`), so a
 * sign-in racing a merge lands on the survivor, and a merged-away contact
 * is never linked. A contact that has gone (or been removed for privacy)
 * resolves to null, and the sign-in makes a separate contact instead.
 */
export async function resolveLinkTarget(
    tx: Prisma.TransactionClient,
    contactId: string,
): Promise<string | null> {
    const resolved = await resolveContact(tx, contactId);
    if (!resolved || resolved.removed) return null;
    return resolved.id;
}

/** What the site says it found: a membership they are on, else details. */
async function foundAs(
    tx: Prisma.TransactionClient,
    organizationId: string,
    contactId: string,
): Promise<FoundAs> {
    const member = await tx.customerSubscription.findFirst({
        where: {
            organizationId,
            contactId,
            status: { in: ["ACTIVE", "PAUSED"] },
        },
        select: { id: true },
    });
    return member ? "membership" : "details";
}

@Injectable()
export class AccountLinkingService {
    constructor(private readonly accounts: CustomerAccountRepository) {}

    async linkOrCreate(
        tx: Prisma.TransactionClient,
        organizationId: string,
        rawEmail: string,
        now: Date,
        /** A phone this same sign-in proved by its own code (DEC-196). */
        provedPhoneE164?: string | null,
    ): Promise<SignInIdentity> {
        const email = normaliseAccountEmail(rawEmail);
        const existing = await this.accounts.findLiveByEmail(
            organizationId,
            email,
            tx,
        );
        if (existing) return this.signInTo(tx, existing, now);

        const holders = await tx.$queryRaw<
            { id: string }[]
        >`SELECT id FROM "Contact"
          WHERE "organizationId" = ${organizationId} AND lower(email) = ${email}
          ORDER BY "createdAt" ASC
          FOR UPDATE`;

        if (holders.length === 0) {
            // No contact has the email: the phone they proved may find them.
            const byPhone = provedPhoneE164
                ? await this.phoneHolder(tx, organizationId, provedPhoneE164)
                : null;
            if (byPhone?.one) {
                const held = await tx.contact.findUniqueOrThrow({
                    where: { id: byPhone.one },
                    select: { email: true },
                });
                // A contact kept by its phone alone takes the proved email.
                if (isReservedContactEmail(held.email)) {
                    await tx.contact.update({
                        where: { id: byPhone.one },
                        data: {
                            email,
                            emailVerifiedAt: now,
                            emailVerifiedVia: "SIGN_IN_CODE",
                        },
                    });
                }
                return this.open(tx, organizationId, byPhone.one, email, now, {
                    found: true,
                });
            }
            const contact = await tx.contact.create({
                data: {
                    organizationId,
                    email,
                    source: "site-account",
                    emailVerifiedAt: now,
                    emailVerifiedVia: "SIGN_IN_CODE",
                },
                select: { id: true },
            });
            await emitWebhook(tx, {
                organizationId: organizationId,
                type: "customer.created",
                id: contact.id,
            });
            if (byPhone && provedPhoneE164) {
                await this.tellStaffOfPhone(
                    tx,
                    organizationId,
                    byPhone,
                    provedPhoneE164,
                );
            }
            return this.open(tx, organizationId, contact.id, email, now);
        }

        // Exactly one contact holds it: theirs, by the code just entered.
        const target =
            holders.length === 1
                ? await resolveLinkTarget(tx, holders[0].id)
                : null;
        if (
            target &&
            !(await this.accounts.findLiveForContact(
                organizationId,
                target,
                tx,
            )) &&
            !(await this.split(tx, organizationId, target, { email }))
        ) {
            await tx.contact.update({
                where: { id: target },
                data: {
                    emailVerifiedAt: now,
                    emailVerifiedVia: "SIGN_IN_CODE",
                },
            });
            return this.open(tx, organizationId, target, email, now, {
                found: true,
            });
        }
        if (holders.length > 1) {
            await this.tellStaff(
                tx,
                organizationId,
                holders[0].id,
                maskEmail(email),
            );
        }

        // A separate contact: it cannot hold the email, so it carries the
        // reserved placeholder built from its own id.
        const separate = await tx.contact.create({
            data: {
                organizationId,
                email: `pending+${randomUUID()}@account.invalid`,
                source: "site-account",
            },
            select: { id: true },
        });
        await tx.contact.update({
            where: { id: separate.id },
            data: { email: reservedAccountEmail(separate.id) },
        });
        await emitWebhook(tx, {
            organizationId: organizationId,
            type: "customer.created",
            id: separate.id,
        });
        return this.open(tx, organizationId, separate.id, email, now);
    }

    /**
     * The one contact a proved phone links to (DEC-319), or the oldest of
     * several for the staff notice, or the one that holds the phone
     * untrusted (a visitor typed it: never linked, staff are told); null
     * for none, for one that already signs in as someone, and for a pair
     * staff split. Phones compare as `duplicates.ts` `normalisePhone`, and
     * outside India never as Indian (`bareIsIndianIn`); never a removed or
     * merged contact (`contactsWithPhone`, which holds each FOR SHARE
     * against a merge).
     */
    private async phoneHolder(
        tx: Prisma.TransactionClient,
        organizationId: string,
        phoneE164: string,
    ): Promise<{ one?: string; several?: string; untrusted?: string } | null> {
        const indian = await bareIsIndianIn(tx, organizationId);
        const key = normalisePhone(phoneE164, indian);
        if (!key) return null;
        const holders = await contactsWithPhone(
            tx,
            organizationId,
            key,
            indian,
        );
        if (holders.length === 0) return null;
        if (holders.length > 1) return { several: holders[0].id };
        const id = holders[0].id;
        if (await this.accounts.findLiveForContact(organizationId, id, tx)) {
            return null;
        }
        if (await this.split(tx, organizationId, id, { phoneE164 })) {
            return null;
        }
        return holders[0].trusted ? { one: id } : { untrusted: id };
    }

    /** The staff notice for a proved phone that linked nobody. */
    private async tellStaffOfPhone(
        tx: Prisma.TransactionClient,
        organizationId: string,
        holder: { several?: string; untrusted?: string },
        phoneE164: string,
    ): Promise<void> {
        const what = maskPhone(phoneE164);
        if (holder.several) {
            await this.tellStaff(tx, organizationId, holder.several, what);
        } else if (holder.untrusted) {
            await this.tellStaff(
                tx,
                organizationId,
                holder.untrusted,
                what,
                `Someone signed in on your website with ${what}. A customer has that number, but it was only typed on a booking, an order or a form, so nothing was linked. Check them, and merge them if they are the same person.`,
            );
        }
    }

    /**
     * Whether staff said "This isn't them" of this contact and an account
     * with this email or phone: a pair staff split stays split.
     */
    private async split(
        tx: Prisma.TransactionClient,
        organizationId: string,
        contactId: string,
        who: { email?: string; phoneE164?: string },
    ): Promise<boolean> {
        const row = await tx.customerAccount.findFirst({
            where: {
                organizationId,
                unlinkedFromContactId: contactId,
                ...(who.email
                    ? { email: who.email }
                    : { phoneE164: who.phoneE164 }),
            },
            select: { id: true },
        });
        return row !== null;
    }

    /**
     * Tell whoever may merge customers that a sign-in matched more than
     * one of them (DEC-319): nothing was linked. One unread notice per
     * customer; `what` is masked, never the whole email or number.
     */
    private async tellStaff(
        tx: Prisma.TransactionClient,
        organizationId: string,
        contactId: string,
        what: string,
        body = `Someone signed in on your website with ${what}, which more than one customer has. Nothing was linked. Check them, and merge them if they are the same person.`,
    ): Promise<void> {
        const waiting = await tx.notification.findFirst({
            where: {
                organizationId,
                type: SAME_PERSON_NOTICE,
                contactId,
                readAt: null,
            },
            select: { id: true },
        });
        if (waiting) return;
        await tx.notification.create({
            data: {
                organizationId,
                ...noticeOf(SAME_PERSON_NOTICE, { contactId }),
                title: "Two customers may be the same person",
                body,
            },
            select: { id: true },
        });
    }

    /**
     * Who a phone just proved by WhatsApp code is, for a business whose
     * customers may sign up by phone alone (DEC-196). The live account
     * holding the phone signs in as an email's would (merged, blocked);
     * with none, the one contact that has this phone takes a phone-only
     * account (DEC-319: the code proves the number); with several, or none,
     * a new contact kept by the phone, with the reserved
     * `phone+…@phone.invalid` placeholder for an email.
     *
     * Two first sign-ins for one phone race on the account's unique phone:
     * the loser's transaction fails with P2002 and the caller runs it again.
     */
    async linkOrCreateByPhone(
        tx: Prisma.TransactionClient,
        organizationId: string,
        phoneE164: string,
        now: Date,
    ): Promise<SignInIdentity> {
        const existing = await this.accounts.findLiveByPhone(
            organizationId,
            phoneE164,
            tx,
        );
        if (existing) return this.signInTo(tx, existing, now);
        // The one contact with this phone, now that its code proves it
        // (DEC-319); several are left for staff.
        const holder = await this.phoneHolder(tx, organizationId, phoneE164);
        if (holder?.one) {
            const account = await this.accounts.createByPhone(
                {
                    organizationId,
                    contactId: holder.one,
                    phoneE164,
                    verifiedAt: now,
                },
                tx,
            );
            return {
                kind: "signed-in",
                account,
                found: await foundAs(tx, organizationId, holder.one),
            };
        }
        if (holder) {
            await this.tellStaffOfPhone(tx, organizationId, holder, phoneE164);
        }
        const contact = await tx.contact.create({
            data: {
                organizationId,
                email: reservedPhoneEmail(),
                phone: phoneE164,
                phoneTrusted: true,
                source: "site-account",
            },
            select: { id: true },
        });
        await emitWebhook(tx, {
            organizationId: organizationId,
            type: "customer.created",
            id: contact.id,
        });
        const account = await this.accounts.createByPhone(
            {
                organizationId,
                contactId: contact.id,
                phoneE164,
                verifiedAt: now,
            },
            tx,
        );
        return { kind: "signed-in", account };
    }

    /**
     * Put a just-proved phone on an account whose email was just proved
     * (DEC-196). A phone another live account holds stays where it is:
     * moving it is staff's call (a recycled number), not a sign-in's.
     */
    async addPhone(
        tx: Prisma.TransactionClient,
        organizationId: string,
        accountId: string,
        phoneE164: string,
        now: Date,
    ): Promise<void> {
        const holder = await tx.customerAccount.findFirst({
            where: {
                organizationId,
                phoneE164,
                status: { in: [...LIVE_ACCOUNT_STATUSES] },
                id: { not: accountId },
            },
            select: { id: true },
        });
        if (holder) return;
        await tx.customerAccount.updateMany({
            where: { id: accountId, organizationId },
            data: { phoneE164, phoneVerifiedAt: now },
        });
        // Another customer has this number (DEC-319): the account has a
        // contact of its own by now, and joining two is a merge, which is
        // staff's. They are told once.
        const indian = await bareIsIndianIn(tx, organizationId);
        const key = normalisePhone(phoneE164, indian);
        const own = await tx.customerAccount.findFirst({
            where: { id: accountId, organizationId },
            select: { contactId: true, contact: { select: { phone: true } } },
        });
        // Their own contact's phone, when it is this number, is now proved.
        if (own && key && normalisePhone(own.contact.phone, indian) === key) {
            await tx.contact.updateMany({
                where: { id: own.contactId, organizationId },
                data: { phoneTrusted: true },
            });
        }
        const other = key
            ? (await contactsWithPhone(tx, organizationId, key, indian)).find(
                  (c) => c.id !== own?.contactId,
              )
            : undefined;
        if (other) {
            await this.tellStaff(
                tx,
                organizationId,
                other.id,
                maskPhone(phoneE164),
            );
        }
    }

    private async open(
        tx: Prisma.TransactionClient,
        organizationId: string,
        contactId: string,
        email: string,
        now: Date,
        /** The contact was the business's already (DEC-319). */
        as: { found?: boolean } = {},
    ): Promise<SignInIdentity> {
        const account = await this.accounts.create(
            { organizationId, contactId, email, verifiedAt: now },
            tx,
        );
        return as.found
            ? {
                  kind: "signed-in",
                  account,
                  found: await foundAs(tx, organizationId, contactId),
              }
            : { kind: "signed-in", account };
    }

    private async signInTo(
        tx: Prisma.TransactionClient,
        account: CustomerAccount,
        now: Date,
    ): Promise<SignInIdentity> {
        if (account.status === "BLOCKED") return { kind: "blocked" };
        if (account.status === "MERGED") {
            let survivor: CustomerAccount | null = account;
            for (let hop = 0; hop < MAX_MERGE_HOPS; hop += 1) {
                if (!survivor?.mergedIntoId) break;
                survivor = await tx.customerAccount.findFirst({
                    where: {
                        id: survivor.mergedIntoId,
                        organizationId: account.organizationId,
                    },
                });
            }
            return {
                kind: "merged",
                maskedEmail: maskSignIn(survivor ?? account),
            };
        }
        const signedIn = await tx.customerAccount.update({
            where: { id: account.id },
            data: { lastSignedInAt: now },
        });
        return { kind: "signed-in", account: signedIn };
    }
}
