import type { HomeDoneItem, HomeDoneToday } from "./cards-model";

/**
 * "N of M done today" (DEC-307): the API's count, with what was done here
 * since Home was read added on. Doing a row moves it from open to done, so
 * the total stays; it grows only when more was done than Home knew of.
 * Pure.
 */
export function doneTodayView(
    server: HomeDoneToday,
    local: readonly HomeDoneItem[],
    gone: ReadonlySet<string> = new Set(),
): { count: number; total: number; items: HomeDoneItem[] } {
    const known = new Set(server.items.map((i) => i.id));
    const fresh = local.filter((i) => !known.has(i.id));
    const items = [...fresh, ...server.items]
        .filter((i) => !gone.has(i.id))
        .sort((a, b) => Date.parse(b.doneAt) - Date.parse(a.doneAt));
    const removed = server.items.filter((i) => gone.has(i.id)).length;
    const count = Math.max(0, server.count + fresh.length - removed);
    return { count, total: Math.max(server.total, count), items };
}

/** "3 of 8 done today". */
export function doneTodayLabel(count: number, total: number): string {
    return `${count} of ${total} done today`;
}
