import { count } from "@/lib/format/plural";

import type { EmailGroup, EmailRow } from "./queries";

/**
 * The email list's rules (list E, DEC-303): what the toolbar narrows, the
 * count, and how a row's words read. Pure, so the desk and the phone agree.
 */

export type OnFilter = "all" | "on" | "off" | "always";

export interface ListQuery {
    q: string;
    on: OnFilter;
    /** "all", "saroh" (not edited), or a person's name. */
    by: string;
}

export const ALL_QUERY: ListQuery = { q: "", on: "all", by: "all" };

export const narrowed = (q: ListQuery) =>
    q.q.trim() !== "" || q.on !== "all" || q.by !== "all";

const plain = (s: string) => s.replace(/[{}]/g, "").toLowerCase();

function matches(row: EmailRow, q: ListQuery): boolean {
    const term = q.q.trim().toLowerCase();
    if (
        term &&
        ![row.label, row.goesWhen, row.subject ?? ""].some((s) =>
            plain(s).includes(term),
        )
    ) {
        return false;
    }
    if (q.on === "always" && row.switch) return false;
    if (q.on === "on" && !(row.switch === null || row.switch.on)) return false;
    if (q.on === "off" && !(row.switch && !row.switch.on)) return false;
    if (q.by === "saroh" && row.wording !== "saroh") return false;
    if (q.by !== "all" && q.by !== "saroh" && row.lastEditedBy !== q.by) {
        return false;
    }
    return true;
}

/** The groups with only the rows the query keeps; an emptied group goes. */
export function filterGroups(
    groups: readonly EmailGroup[],
    q: ListQuery,
): EmailGroup[] {
    return groups
        .map((g) => ({ ...g, rows: g.rows.filter((r) => matches(r, q)) }))
        .filter((g) => g.rows.length > 0);
}

export const allRows = (groups: readonly EmailGroup[]) =>
    groups.flatMap((g) => g.rows);

/** Who edited any email, A to Z: the Edited by filter's people. */
export function editors(groups: readonly EmailGroup[]): string[] {
    return Array.from(
        new Set(
            allRows(groups).flatMap((r) =>
                r.wording === "edited" && r.lastEditedBy
                    ? [r.lastEditedBy]
                    : [],
            ),
        ),
    ).sort((a, b) => a.localeCompare(b));
}

/** "15 emails · 9 of 11 optional on"; "4 of 15 emails" while narrowed. */
export function countLine(
    groups: readonly EmailGroup[],
    shown: readonly EmailGroup[],
): string {
    const rows = allRows(groups);
    const optional = rows.filter((r) => r.switch);
    const on = optional.filter((r) => r.switch?.on).length;
    const showing = allRows(shown).length;
    const head =
        showing === rows.length
            ? count(rows.length, "email")
            : `${showing} of ${count(rows.length, "email")}`;
    return optional.length > 0
        ? `${head} · ${on} of ${optional.length} optional on`
        : head;
}

export type SubjectPart = { text: string } | { detail: string };

/** A subject's words and its details (`{Invoice number}`), in order. */
export function subjectParts(subject: string): SubjectPart[] {
    const parts: SubjectPart[] = [];
    for (const piece of subject.split(/(\{[^{}]{1,60}\})/)) {
        if (!piece) continue;
        const detail = /^\{(.+)\}$/.exec(piece);
        parts.push(detail ? { detail: detail[1].trim() } : { text: piece });
    }
    return parts;
}

/** What the Wording column says. */
export const wordingWords = (row: EmailRow) =>
    row.wording === "edited" ? "Edited" : "Saroh's";

/** The phone's line under an edited row's name: "Your wording · Akash". */
export function phoneWordingLine(row: EmailRow): string | null {
    if (row.sentBy === "saroh") return "Sent by Saroh";
    if (row.wording !== "edited") return null;
    return row.lastEditedBy
        ? `Your wording · ${row.lastEditedBy}`
        : "Your wording";
}

/** Whether this person may flip the row's switch. */
export const mayFlip = (row: EmailRow, canChange: boolean) =>
    Boolean(row.switch && canChange && row.switch.canChange);
