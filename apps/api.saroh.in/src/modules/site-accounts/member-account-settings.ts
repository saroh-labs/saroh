import type { MemberAccountSettings, Prisma } from "@saroh/database";

/*
 * What members see in their account on the business's site (DEC-312,
 * DEC-316, board FD-VG9-4). One switch per part of the record; no row is
 * the Recommended setup, everything on. Bookings are always shown and
 * staff notes and marks never, so neither is a switch.
 *
 * The API leaves out what is off: every account read asks `memberShows`,
 * never only the site's drawing.
 */

export interface MemberAccountShows {
    /** Plan name, days left and when it renews. */
    membership: boolean;
    /** Each check-in from the last 3 months, with the total for 30 days. */
    visits: boolean;
    /** Credits left on class packs and when they end. */
    packs: boolean;
    /** Paid and due invoices, each with its PDF. */
    invoices: boolean;
    /** A Pay button on a due invoice; only ever with `invoices` on. */
    payOnline: boolean;
}

export const MEMBER_SHOWS_FIELDS = [
    "membership",
    "visits",
    "packs",
    "invoices",
    "payOnline",
] as const satisfies readonly (keyof MemberAccountShows)[];

/** The board's Recommended picks: everything on. */
export const MEMBER_SHOWS_RECOMMENDED: MemberAccountShows = {
    membership: true,
    visits: true,
    packs: true,
    invoices: true,
    payOnline: true,
};

type Db = Pick<Prisma.TransactionClient, "memberAccountSettings">;

/** The switches as saved, or the Recommended ones when there is no row. */
export function showsOf(
    row: Pick<MemberAccountSettings, keyof MemberAccountShows> | null,
): MemberAccountShows {
    if (!row) return { ...MEMBER_SHOWS_RECOMMENDED };
    return {
        membership: row.membership,
        visits: row.visits,
        packs: row.packs,
        invoices: row.invoices,
        payOnline: row.payOnline,
    };
}

/**
 * What a member's account may carry: the saved switches, with Pay only
 * where invoices are shown at all (a hidden invoice can't be paid here).
 */
export function memberView(shows: MemberAccountShows): MemberAccountShows {
    return { ...shows, payOnline: shows.invoices && shows.payOnline };
}

export async function readShows(
    db: Db,
    organizationId: string,
): Promise<MemberAccountShows> {
    const row = await db.memberAccountSettings.findUnique({
        where: { organizationId },
    });
    return showsOf(row);
}

/** What the account area may carry for this business's members. */
export async function memberShows(
    db: Db,
    organizationId: string,
): Promise<MemberAccountShows> {
    return memberView(await readShows(db, organizationId));
}

/**
 * Classes left as the account may show them: the membership's month only
 * with membership on, packs only with packs on; nothing left is null.
 */
export function classesShown<
    T extends { membership: unknown; packs: readonly unknown[] },
>(classes: T | null, shows: MemberAccountShows): T | null {
    if (!classes) return null;
    const next = {
        ...classes,
        membership: shows.membership ? classes.membership : null,
        packs: shows.packs ? classes.packs : [],
    };
    return next.membership === null && next.packs.length === 0 ? null : next;
}
