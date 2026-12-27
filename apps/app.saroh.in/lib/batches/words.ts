import type { BatchDetail, BatchPlanTick, BatchRules } from "./types";

/*
 * How batches read in the app (FD-VG6-3B, FD-VG6-4): days, times and
 * the Recommended picks. Days are 0 Sunday … 6 Saturday, shown Monday first.
 */

const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAY_CHIPS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
/** Monday first, as the boards draw the week. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0];

export function mondayFirst(days: readonly number[]): number[] {
    return WEEK.filter((d) => days.includes(d));
}

/** "Mon to Fri", "Mon, Wed and Fri", "Tue and Thu", "Sat and Sun". */
export function daysText(days: readonly number[]): string {
    const list = mondayFirst(days);
    if (list.length === 0) return "No days";
    if (list.length === 1) return SHORT[list[0]];
    const at = list.map((d) => WEEK.indexOf(d));
    const run = at.every((x, i) => i === 0 || x === at[i - 1] + 1);
    if (run && list.length >= 3) {
        return `${SHORT[list[0]]} to ${SHORT[list[list.length - 1]]}`;
    }
    const names = list.map((d) => SHORT[d]);
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** A minute of the day as "6:30 am". */
export function timeText(minute: number): string {
    const h = Math.floor(minute / 60);
    const m = minute % 60;
    const half = h >= 12 ? "pm" : "am";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${half}`;
}

export function hhmm(minute: number): string {
    return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

export function minuteOf(hhmmText: string): number {
    const [h, m] = hhmmText.split(":").map(Number);
    return h * 60 + m;
}

/** "9 of 12 joined", "12 of 12 · 2 waiting". */
export function fillText(b: {
    joined: number;
    pending: number;
    places: number;
    waiting: number;
}): string {
    const n = b.joined + b.pending;
    if (b.waiting > 0) return `${n} of ${b.places} · ${b.waiting} waiting`;
    return `${n} of ${b.places} joined`;
}

/** Why a plan already includes a batch of this class; null when it doesn't. */
export function planIncludes(
    p: Pick<BatchPlanTick, "everyClass" | "serviceIds">,
    serviceId: string,
): string | null {
    if (p.everyClass) return "Includes every class";
    return p.serviceIds.includes(serviceId)
        ? "Includes this whole class"
        : null;
}

/** What taking days off or adding them does, said before saving. */
export function dayChangeWords(
    was: readonly number[],
    now: readonly number[],
): string[] {
    const gone = was.filter((d) => !now.includes(d));
    const added = now.filter((d) => !was.includes(d));
    return [
        ...(gone.length > 0
            ? [
                  `${daysText(gone)} ${gone.length === 1 ? "stops" : "stop"}: no new class is booked for members then. Classes already booked stay booked. Times this batch added stop selling. Times the class already had stay open.`,
              ]
            : []),
        ...(added.length > 0
            ? [
                  `${daysText(added)} ${added.length === 1 ? "isn't" : "aren't"} booked for anyone who has already joined.`,
              ]
            : []),
    ];
}

/** What someone's place pays with, or why it books no class. */
export function joinedNote(
    j: Pick<
        BatchDetail["joined"][number],
        "status" | "days" | "needsCredit" | "pays"
    >,
): string {
    if (j.status === "PENDING") return "Waiting for you";
    // Every day they joined for was taken off the batch.
    if (j.days.length === 0) return "Their days no longer run";
    return j.needsCredit ? "Needs a membership or pack" : j.pays;
}

/** "2 in line": past anyone already emailed a place. */
export function lineText(
    waiting: readonly Pick<
        BatchDetail["waiting"][number],
        "id" | "heldUntil"
    >[],
    id: string,
): string {
    const n =
        waiting.filter((w) => !w.heldUntil).findIndex((w) => w.id === id) + 1;
    return `${n} in line`;
}

/** What taking someone out does, said before it is done. */
export function takeOutWords(someoneWaits: boolean): string {
    return `Their classes this week stay booked. Later ones are cancelled, and any class used from a pack or a month's allowance goes back. If you email customers, they're told once. ${someoneWaits ? "Their place goes to the next person on the waitlist." : "Their place opens up."}`;
}

/** Who a "Join" email can reach, and where it sends them; null when neither. */
export function joinMail(d: BatchDetail): string | null {
    const emails = Array.from(
        new Set(d.singles.flatMap((s) => (s.email ? [s.email] : []))),
    );
    if (emails.length === 0 || !d.joinUrl) return null;
    const subject = `Join ${d.batch.name}`;
    const body = `Keep your place every week: join ${d.batch.name}, ${daysText(d.batch.days)} at ${timeText(d.batch.startMinute)}. Join here: ${d.joinUrl}`;
    return `mailto:?bcc=${encodeURIComponent(emails.join(","))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** The boards' Recommended picks (DEC-312). */
export const RECOMMENDED_BATCH: BatchRules = {
    placesLeft: "ALWAYS",
    dropInPrice: true,
    pickDays: true,
    approval: false,
    packs: "NEXT",
    singlesFill: true,
    skipHours: 12,
    aheadWeeks: 2,
    freedPlace: "OFFER",
};

/** "When a place frees up" (DEC-315): the Recommended first. */
export const FREED_PLACE_OPTIONS = [
    {
        value: "OFFER",
        label: "Email the next person and hold it for 12 hours",
        note: "They take it from their account. If they don't, it goes to the next person.",
    },
    {
        value: "AUTO",
        label: "Add the next person straight away",
        note: "Their classes are booked for them, or you're asked first if joins need your yes. No email goes to them.",
    },
] as const;

export const PLACES_LEFT_OPTIONS = [
    { value: "ALWAYS", label: "Always" },
    { value: "FEW", label: "5 or fewer" },
    { value: "NEVER", label: "Never" },
] as const;
