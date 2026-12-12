import type { LookId } from "@saroh/block-contract";

/**
 * The chrome's line icons under a look (DEC-172, U5), as the fixed boards
 * draw them: Folio's square ends at 1.5, Quiet's round ends at 1.25, Live's
 * at 1.75. Always beside words or inside a named control, so each is
 * `aria-hidden`. No `"use client"`: the server's header and the browser's
 * menu and dock draw the same marks.
 */
export type LookIconName =
    | "menu"
    | "close"
    | "arrow"
    | "home"
    | "book"
    | "shop"
    | "you"
    | "page"
    | "call"
    | "chat"
    | "pin"
    | "lock"
    | "check"
    | "clock"
    | "mail";

const PATHS: Record<LookIconName, string> = {
    menu: "M4 7h16M4 12h16M4 17h16",
    close: "M6 6l12 12M18 6L6 18",
    arrow: "M5 12h14M13 6l6 6-6 6",
    home: "M4 10.5L12 4l8 6.5V20h-5.5v-6h-5v6H4z",
    book: "M12 5v14M5 12h14",
    shop: "M5.5 8.5h13l-1 11.5h-11zM9 8.5V7a3 3 0 0 1 6 0v1.5",
    you: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
    page: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    call: "M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z",
    chat: "M4 5h16v11H9l-5 4z",
    // Get directions (U7): a map pin, never a refresh arrow.
    pin: "M12 21s-6.5-5.9-6.5-11a6.5 6.5 0 0 1 13 0c0 5.1-6.5 11-6.5 11zM12 12.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5z",
    // The checkout (U9): the pay button, a done step, waiting on a payment.
    lock: "M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
    check: "M5 12.5l4.5 4.5L19 7.5",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2",
    // Email us (DEC-295, board FTT-Chrome F).
    mail: "M3.5 5.5h17v13h-17zM4 6.5l8 6 8-6",
};

/** Quiet's menu is two lines (VDHeader); the others draw three. */
const QUIET_MENU = "M4 8h16M4 16h16";

const STROKE: Record<LookId, { width: number; cap: "square" | "round" }> = {
    folio: { width: 1.5, cap: "square" },
    quiet: { width: 1.25, cap: "round" },
    live: { width: 1.75, cap: "round" },
};

/** With no look: the booking frames' own back and close strokes. */
const CLASSIC_STROKE = { width: 1.75, cap: "round" } as const;

export function LookIcon({
    name,
    look,
    size = 22,
}: {
    name: LookIconName;
    /** Absent: Classic's stroke (plan U16). */
    look?: LookId;
    size?: number;
}) {
    const stroke = look ? STROKE[look] : CLASSIC_STROKE;
    const d = name === "menu" && look === "quiet" ? QUIET_MENU : PATHS[name];
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke.width}
            strokeLinecap={stroke.cap}
            strokeLinejoin={stroke.cap === "square" ? "miter" : "round"}
            aria-hidden="true"
            className="block shrink-0"
        >
            <path d={d} />
        </svg>
    );
}
