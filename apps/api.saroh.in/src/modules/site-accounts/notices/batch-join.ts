import { dayWords, isTimeZone } from "../../../common/words-format";
import { accountAreaOn } from "../account-area";
import { contactSiteOrigin } from "../notice-link";
import { defineNotice, firstWord } from "./notice";

/**
 * A member's place in a batch (DEC-315): the business said yes or no to a
 * join that waited for it, and one message when they leave or the business
 * takes them out, for all the classes let go with it. Read again when `customer.notify` runs, so one
 * that no longer stands tells nobody. No switch of its own: a member
 * waiting for an answer is always told it.
 */

export interface BatchJoinVars {
    business: string;
    firstName: string | null;
    /** The batch's name. */
    batch: string;
    /** The last day still booked, for someone leaving; null otherwise. */
    keptUntil: Date | null;
    timeZone: string;
    /** Their Bookings on the business's site; null: no link. */
    link: string | null;
}

export interface BatchJoinNotice {
    kind: "BATCH_JOIN_APPROVED" | "BATCH_JOIN_DECLINED" | "BATCH_LEFT";
    batchJoin: BatchJoinVars;
}

/** "Sun 3 Jan", in the class's zone. */
export function keptUntilWords(b: BatchJoinVars): string {
    return b.keptUntil
        ? dayWords(b.keptUntil, isTimeZone(b.timeZone) ? b.timeZone : "UTC", {
              weekday: true,
          })
        : "";
}

export const batchJoinNotice = defineNotice<BatchJoinNotice>({
    setting: null,
    load: async (tx, organizationId, payload) => {
        if (!payload.batchEnrollmentId) return null;
        const kind = payload.kind as BatchJoinNotice["kind"];
        const e = await tx.batchEnrollment.findFirst({
            where: { id: payload.batchEnrollmentId, organizationId },
            select: {
                contactId: true,
                status: true,
                keepUntil: true,
                batch: {
                    select: {
                        name: true,
                        service: { select: { timezone: true } },
                    },
                },
                contact: { select: { firstName: true } },
                organization: { select: { name: true } },
            },
        });
        if (!e) return null;
        if (e.status !== (kind === "BATCH_JOIN_APPROVED" ? "ACTIVE" : "ENDED"))
            return null;
        if (kind === "BATCH_LEFT" && !e.keepUntil) return null;
        const origin = accountAreaOn()
            ? await contactSiteOrigin(tx, organizationId, e.contactId).catch(
                  () => null,
              )
            : null;
        return {
            contactId: e.contactId,
            vars: {
                kind,
                batchJoin: {
                    business: e.organization.name,
                    firstName: firstWord(e.contact.firstName),
                    batch: e.batch.name,
                    keptUntil: kind === "BATCH_LEFT" ? e.keepUntil : null,
                    timeZone: e.batch.service.timezone,
                    link: origin ? `${origin}/account/bookings` : null,
                },
            },
        };
    },
    sentence: ({ kind, batchJoin: b }) => {
        switch (kind) {
            case "BATCH_JOIN_APPROVED":
                return `${b.business} said yes. You have a place in ${b.batch}.`;
            case "BATCH_JOIN_DECLINED":
                return `${b.business} turned down your request to join ${b.batch}. Nothing was taken from your membership or pack.`;
            case "BATCH_LEFT":
                return `You're no longer in ${b.batch}. Its classes after ${keptUntilWords(b)} are no longer booked for you.`;
        }
    },
    subject: ({ kind, batchJoin: b }) => {
        switch (kind) {
            case "BATCH_JOIN_APPROVED":
                return `You have a place in ${b.batch}`;
            case "BATCH_JOIN_DECLINED":
                return `Your request to join ${b.batch}`;
            case "BATCH_LEFT":
                return `You're no longer in ${b.batch}`;
        }
    },
    backLink: ({ batchJoin: b }) =>
        b.link ? { lead: "See your bookings:", url: b.link } : null,
    names: ({ batchJoin: b }) => ({
        business: b.business,
        firstName: b.firstName,
    }),
});
