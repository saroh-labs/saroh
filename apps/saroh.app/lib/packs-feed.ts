import { resolveVariant } from "@saroh/block-contract";
import type { PacksFeed, PublicPack } from "@saroh/site-blocks";
import { showsPacks } from "@saroh/site-blocks";

/**
 * The Class packs block's packs, for a page that has one (round-2 G20), as
 * the Plans block's are read (`plans-feed.ts`): on the server, only for a
 * page that draws the block, with where "Ask about this pack" goes and
 * whether Buy can be paid online now.
 *
 * Pure apart from `read`, so the rule is testable without the app's env.
 */
export function hasPacks(
    sections: readonly { type: string; content?: unknown }[],
): boolean {
    // A Plans block that sells packs too reads them (DEC-228).
    return sections.some(showsPacks);
}

/** The packs on sale, and whether Buy can be paid online now. */
export interface PacksRead {
    packs: PublicPack[];
    payOnline: boolean;
    /** The business isn't taking orders on this site (#800). */
    notTakingOrders?: boolean;
    /** The read failed: not "none", so the block says so. */
    failed?: boolean;
}

export async function packsFeed(
    sections: readonly { type: string; content?: unknown }[],
    /** The page with the site's enquiry form, or null when it has none. */
    askHref: string | null,
    read: () => Promise<PacksRead>,
): Promise<PacksFeed | undefined> {
    if (!hasPacks(sections)) return undefined;
    // Class packs off or no pack on sale is an empty list, which draws
    // nothing. A failed read is not (the reader never throws).
    const { packs, payOnline, notTakingOrders, failed } = await read();
    return {
        ...(failed ? { failed: true } : {}),
        packs,
        payOnline,
        askHref,
        ...(notTakingOrders ? { notTakingOrders: true } : {}),
    };
}

interface PackPage {
    path: string;
    isHome: boolean;
    sections: { type: string; content?: unknown }[];
}

/**
 * Where a By class Timetable's pack line links (D19, owner 10 Dec): the
 * page that sells the packs today, the first with a Class packs block (or
 * Plans selling packs), home first. Null on a page with no such
 * Timetable, a site with no page selling packs, or no pack on sale (or a
 * read that failed), so the line is never drawn without somewhere to buy.
 */
export async function timetablePacksHref(
    sections: readonly { type: string; content?: unknown }[],
    pages: readonly PackPage[],
    read: () => Promise<PacksRead>,
): Promise<string | null> {
    const byClass = sections.some(
        (s) =>
            s.type === "timetable" &&
            resolveVariant("timetable", s.content) === "byClass",
    );
    if (!byClass) return null;
    const page = [...pages]
        .sort((a, b) => Number(b.isHome) - Number(a.isHome))
        .find((p) => hasPacks(p.sections));
    if (!page) return null;
    const { packs, failed } = await read();
    if (failed || packs.length === 0) return null;
    if (page.isHome) return "/";
    return page.path.startsWith("/") ? page.path : `/${page.path}`;
}
