import { resolveVariant, sectionFrameOf } from "@saroh/block-contract";

interface PageLike {
    path: string;
    sections: readonly { type: string; content: unknown }[];
}

/** The page a site's whole week of classes is on. */
export interface TimetablePage {
    href: string;
    /** It says so in a week with no classes, so it is never a blank page. */
    saysEmpty: boolean;
}

/** A week of classes: a Timetable in any layout but its batches. */
const isWeek = (s: { type: string; content: unknown }) =>
    s.type === "timetable" &&
    resolveVariant("timetable", s.content) !== "batches";

/** The anchor of a page's own week, or null when it has none to jump to. */
export function weekAnchorOf(sections: PageLike["sections"]): string | null {
    const week = sections.find(isWeek);
    return (week && sectionFrameOf(week.content).anchor) ?? null;
}

/** The published timetable page other than `current`, or null. */
export function timetablePageOf(
    pages: readonly (PageLike & { isHome?: boolean })[],
    current: string,
): TimetablePage | null {
    const has = pages.filter(
        (p) => !p.isHome && p.path !== current && p.sections.some(isWeek),
    );
    const page = has.find((p) => p.path === "/timetable") ?? has.at(0);
    if (!page) return null;
    const content = page.sections.find(isWeek)?.content as
        { emptyText?: string } | undefined;
    return {
        href: page.path.startsWith("/") ? page.path : `/${page.path}`,
        saysEmpty: Boolean(content?.emptyText?.trim()),
    };
}
