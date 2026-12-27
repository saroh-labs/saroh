import { dayWords, isTimeZone } from "../../../common/words-format";
import { subscriptionChargesUnderWay } from "../../payments/charge-under-way";
import { paidUpTo } from "../../subscriptions/paid-up-to";
import { renewalThatKeeps } from "../../subscriptions/renew-paid";
import { defineNotice, firstWord } from "./notice";

/**
 * A membership set to end is a week away (DEC-174 U19, #1150): "Your
 * Monthly yoga membership ends on Wed 28 Oct 2026. To keep it, let us know
 * before then", with the way back to their Messages on the business's site.
 * Under Membership emails (MEMBERSHIP), like the other membership notices.
 *
 * Queued by the daily sweep (`subscriptions/membership-ending.handler.ts`),
 * once per membership and end date (`membershipEndingNoticeKey`). Read again
 * when it runs: a membership kept since (no longer set to end), ended
 * already, or now ending on another day tells nobody.
 *
 * It asks them to get in touch to keep it; one who pressed Renew now and
 * hasn't paid is told that paying that bill keeps it.
 */

export interface MembershipEndingVars {
    business: string;
    firstName: string | null;
    plan: string;
    /** When it ends: its last period's end. */
    endsAt: Date;
    timeZone: string;
    /** Their own renewal bill is waiting: paying it keeps the membership. */
    renewalWaiting?: boolean;
    /** An autopay payment for it is already on its way and still taken. */
    paymentComing?: boolean;
    /** Their Messages on the business's site, when there is one. */
    link: string | null;
}

export interface MembershipEndingNotice {
    kind: "MEMBERSHIP_ENDING";
    ending: MembershipEndingVars;
}

/** Once per membership and the day it ends. */
export function membershipEndingNoticeKey(
    subscriptionId: string,
    endsAt: Date,
): string {
    return `membership-ending:${subscriptionId}:${endsAt.toISOString()}`;
}

export function endsOn(m: MembershipEndingVars): string {
    // The stored zone; an unreadable one reads UTC, never another country's.
    const zone = isTimeZone(m.timeZone) ? m.timeZone : "UTC";
    return dayWords(m.endsAt, zone, { weekday: true, year: true });
}

/** After the day it ends: what is charged, and how to keep it. */
export function endingRest(m: MembershipEndingVars): string {
    if (m.renewalWaiting) {
        return " Your renewal bill is waiting to be paid. Pay it before then and your membership carries on.";
    }
    const charged = m.paymentComing
        ? "The autopay payment already on its way will still be taken, and nothing after it."
        : "Nothing more will be charged.";
    return ` ${charged} To keep it, let us know before then.`;
}

/** The sentence: the thread's message and the email's lead. Plain text. */
export function membershipEndingSentence(m: MembershipEndingVars): string {
    return `Your membership ends on ${endsOn(m)}.${endingRest(m)}`;
}

export const membershipEndingNotice = defineNotice<MembershipEndingNotice>({
    setting: "MEMBERSHIP",
    load: async (tx, organizationId, payload, now) => {
        if (
            payload.kind !== "MEMBERSHIP_ENDING" ||
            !payload.subscriptionId ||
            !payload.periodEnd
        ) {
            return null;
        }
        const sub = await tx.customerSubscription.findFirst({
            where: { id: payload.subscriptionId, organizationId },
            select: {
                id: true,
                contactId: true,
                status: true,
                cancelAtPeriodEnd: true,
                currentPeriodEnd: true,
                pausedAt: true,
                pausedUntil: true,
                timezone: true,
                plan: { select: { name: true } },
                contact: { select: { firstName: true } },
                organization: { select: { name: true } },
            },
        });
        // Kept since, ended already, or its end moved: nothing to say.
        if (
            !sub ||
            (sub.status !== "ACTIVE" && sub.status !== "PAUSED") ||
            !sub.cancelAtPeriodEnd
        ) {
            return null;
        }
        const endsAt =
            (await paidUpTo(tx, organizationId, [sub])).get(sub.id) ??
            sub.currentPeriodEnd;
        if (
            endsAt.toISOString() !== payload.periodEnd ||
            endsAt.getTime() <= now.getTime()
        ) {
            return null;
        }
        const keeps = await renewalThatKeeps(tx, organizationId, sub.id);
        const waiting = keeps
            ? await tx.invoice.count({
                  where: {
                      id: keeps.invoiceId,
                      organizationId,
                      status: "ISSUED",
                      periodStart: sub.currentPeriodEnd,
                  },
              })
            : 0;
        const coming = await subscriptionChargesUnderWay(tx, organizationId, [
            sub.id,
        ]);
        return {
            contactId: sub.contactId,
            vars: {
                kind: "MEMBERSHIP_ENDING",
                ending: {
                    business: sub.organization.name,
                    firstName: firstWord(sub.contact.firstName),
                    plan: sub.plan.name,
                    endsAt,
                    timeZone: sub.timezone,
                    renewalWaiting: waiting > 0,
                    paymentComing: coming.has(sub.id),
                    link: null,
                },
            },
        };
    },
    sentence: ({ ending }) => membershipEndingSentence(ending),
    subject: ({ ending }) =>
        `Your ${ending.plan} at ${ending.business} ends on ${endsOn(ending)}`,
    names: ({ ending }) => ({
        business: ending.business,
        firstName: ending.firstName,
    }),
    backLink: ({ ending }) =>
        ending.link
            ? {
                  lead: ending.renewalWaiting
                      ? "Need the bill again, or a question? Send us a message:"
                      : "To keep it, send us a message:",
                  url: ending.link,
              }
            : null,
    withLink: (vars, link) => ({ ...vars, ending: { ...vars.ending, link } }),
});
