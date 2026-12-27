// @vitest-environment jsdom
/**
 * What was done or snoozed on Home goes with the row: once a read no longer
 * has it, the same row coming back is new work, never struck through or
 * hidden; and a snooze ends when the API said, however long Home stays open.
 */
import { act, useEffect } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ranked } from "@/lib/home/cards.fixture";
import type { HomeModel } from "@/lib/home/service";

import type { HomeMarks } from "./home-marks";
import { useHomeMarks } from "./home-marks";

let root: Root;
let marks: HomeMarks;
function Host({ ids }: { ids: string[] }) {
    const held = useHomeMarks({
        needs: [],
        needGroups: null,
        needsRanked: ids.map((id) => ranked(id)),
    } as unknown as HomeModel);
    useEffect(() => {
        marks = held;
    });
    return null;
}
const read = (...ids: string[]) => act(() => root.render(<Host ids={ids} />));

beforeEach(() => {
    vi.useFakeTimers();
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    root = createRoot(document.createElement("div"));
});
afterEach(() => {
    act(() => root.unmount());
    vi.useRealTimers();
});

it("keeps a done row's mark while the row stays, and drops it with the row", () => {
    read("a", "b");
    act(() => marks.setDone("a", { text: "Replied" }));
    read("a", "b");
    expect(marks.done).toHaveProperty("a");
    read("b");
    read("a", "b");
    expect(marks.done).not.toHaveProperty("a");
});

it("drops a mark written after the row had already left", () => {
    read("b");
    act(() => marks.setDone("a", { text: "Replied" }));
    read("a", "b");
    expect(marks.done).not.toHaveProperty("a");
});

it("ends a snooze at the time the API gave", () => {
    read("a");
    act(() =>
        marks.setSnoozed("a", new Date(Date.now() + 60_000).toISOString()),
    );
    expect(marks.snoozed.has("a")).toBe(true);
    vi.advanceTimersByTime(61_000);
    read("a");
    expect(marks.snoozed.has("a")).toBe(false);
});
