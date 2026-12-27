import { accountAreaOn } from "../account-area";
import { contactSiteOrigin } from "../notice-link";
import { defineNotice, firstWord, noticeWhen } from "./notice";

/**
 * A place in a batch held for the next person in line (DEC-315, the
 * business's "Email the next person and hold it for 12 hours"): read again
 * when `customer.notify` runs, so an offer taken, left or run out since it
 * was queued tells nobody. The email leads to their Bookings in the account,
 * where "Take my place" is (`batch-offer.ts` in batches). No switch of its
 * own: the business chose to email when it chose the hold.
 */

export interface BatchOfferVars {
    business: string;
    firstName: string | null;
    /** The batch's name. */
    batch: string;
    /** Until when the place is held for them. */
    heldUntil: Date;
    timeZone: string;
    /** Their Bookings on the business's site; null: no link. */
    link: string | null;
}

export interface BatchOfferNotice {
    kind: "BATCH_PLACE_OFFER";
    batchOffer: BatchOfferVars;
}

export const batchOfferNotice = defineNotice<BatchOfferNotice>({
    setting: null,
    load: async (tx, organizationId, payload, now) => {
        if (!payload.batchEnrollmentId) return null;
        const e = await tx.batchEnrollment.findFirst({
            where: { id: payload.batchEnrollmentId, organizationId },
            select: {
                contactId: true,
                status: true,
                offeredUntil: true,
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
        if (e?.status !== "OFFERED" || !e.offeredUntil) return null;
        if (e.offeredUntil <= now) return null;
        let link: string | null = null;
        if (accountAreaOn()) {
            const origin = await contactSiteOrigin(
                tx,
                organizationId,
                e.contactId,
            ).catch(() => null);
            link = origin ? `${origin}/account/bookings` : null;
        }
        return {
            contactId: e.contactId,
            vars: {
                kind: "BATCH_PLACE_OFFER",
                batchOffer: {
                    business: e.organization.name,
                    firstName: firstWord(e.contact.firstName),
                    batch: e.batch.name,
                    heldUntil: e.offeredUntil,
                    timeZone: e.batch.service.timezone,
                    link,
                },
            },
        };
    },
    sentence: ({ batchOffer: b }) =>
        `A place opened in ${b.batch}. It's held for you until ${noticeWhen(b.heldUntil, b.timeZone)}.`,
    subject: ({ batchOffer: b }) => `A place opened in ${b.batch}`,
    backLink: ({ batchOffer: b }) =>
        b.link ? { lead: "Take your place before then:", url: b.link } : null,
    names: ({ batchOffer: b }) => ({
        business: b.business,
        firstName: b.firstName,
    }),
});
