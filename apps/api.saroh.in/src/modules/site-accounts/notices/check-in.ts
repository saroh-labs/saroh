import { dayWords, timeWords } from "../../../common/words-format";
import { businessTimezone } from "../../bookings/staff-availability";
import { standingsOf } from "../../check-in/standing";
import { accountAreaOn } from "../account-area";
import { contactSiteOrigin } from "../notice-link";
import { defineNotice, firstWord } from "./notice";

/**
 * "You're checked in" after a scan (DEC-313, the business's "Email to the
 * member after check-in"): after every check-in, or only when something is
 * wrong (their membership has ended), as the business chose. Queued with
 * the visit (`check-in/check-in-notices.ts`), once per visit, and read
 * again when it runs: a visit undone since tells nobody. The business's own
 * words and look (DEC-309); no switch of its own among the business's
 * notices, the Check-in setting is its switch. The member has their own
 * (DEC-321): the footer's "Stop these emails", or their account.
 */

export interface CheckInVars {
    business: string;
    firstName: string | null;
    at: Date;
    timeZone: string;
    /** The ended membership or pack's name; null when all is well. */
    ended: string | null;
    /** A paused one instead: until when, or until it is resumed. */
    paused?: { name: string; until: Date | null } | null;
    /** Their account on the business's site; null: no link. */
    link: string | null;
}

export interface CheckInNotice {
    kind: "CHECK_IN";
    checkIn: CheckInVars;
}

type Plan = Pick<CheckInVars, "ended" | "paused" | "timeZone">;

/** "Your Monthly is paused until 3 Jan", or until they resume it. */
function pausedWords(p: { name: string; until: Date | null }, zone: string) {
    return `your ${p.name} is paused${p.until ? ` until ${dayWords(p.until, zone)}` : ""}`;
}

/** The sentence's second half when the membership has ended or is paused. */
export function endedWords({ ended, paused, timeZone }: Plan): string {
    if (paused) {
        return ` Y${pausedWords(paused, timeZone).slice(1)}. Resume it, or pay at the desk next time.`;
    }
    return ended
        ? ` Your ${ended} has ended. Renew it, or pay at the desk next time.`
        : "";
}

export const checkInNotice = defineNotice<CheckInNotice>({
    setting: null,
    // The member's own stop (DEC-321): "Stop these emails" in the footer
    // and the switch in their account. Stopped, they get none, whatever
    // the business's Check-in settings say.
    stopKind: "CHECK_IN",
    load: async (tx, organizationId, payload) => {
        if (!payload.visitId) return null;
        const v = await tx.visit.findFirst({
            where: { id: payload.visitId, organizationId },
            select: {
                contactId: true,
                at: true,
                flag: true,
                contact: { select: { firstName: true } },
                organization: { select: { name: true } },
            },
        });
        if (!v) return null;
        let ended: string | null = null;
        let paused: CheckInVars["paused"] = null;
        if (v.flag === "ENDED_MEMBERSHIP") {
            const standing = (
                await standingsOf(tx, organizationId, [v.contactId], v.at)
            ).get(v.contactId);
            if (standing?.kind === "PAUSED") {
                paused = {
                    name: standing.name,
                    until: standing.until ? new Date(standing.until) : null,
                };
            } else if (standing?.kind === "ENDED") {
                ended = standing.name;
            }
            // Renewed since the scan: nothing is wrong to tell them.
        }
        let link: string | null = null;
        if (accountAreaOn()) {
            const origin = await contactSiteOrigin(
                tx,
                organizationId,
                v.contactId,
            ).catch(() => null);
            link = origin ? `${origin}/account` : null;
        }
        return {
            contactId: v.contactId,
            vars: {
                kind: "CHECK_IN",
                checkIn: {
                    business: v.organization.name,
                    firstName: firstWord(v.contact.firstName),
                    at: v.at,
                    timeZone: await businessTimezone(tx, organizationId),
                    ended,
                    paused,
                    link,
                },
            },
        };
    },
    sentence: ({ checkIn: c }) =>
        `You checked in at ${c.business} at ${timeWords(c.at, c.timeZone)}.${endedWords(c)}`,
    subject: ({ checkIn: c }) =>
        c.paused
            ? `Checked in at ${c.business}: ${pausedWords(c.paused, c.timeZone)}`
            : c.ended
              ? `Checked in at ${c.business}: your ${c.ended} has ended`
              : `You're checked in at ${c.business}`,
    backLink: ({ checkIn: c }) =>
        c.link ? { lead: "Your visits and membership:", url: c.link } : null,
    names: ({ checkIn: c }) => ({
        business: c.business,
        firstName: c.firstName,
    }),
});
