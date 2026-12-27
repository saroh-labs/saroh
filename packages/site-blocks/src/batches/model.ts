import type {
    SignedInCustomer,
    SignInApi,
    SignInOptions,
} from "../account/api";
import type {
    CreditFor,
    Result,
    SignedInBookRequest,
} from "../booking-flow/api";
import type { BookResult, OfferedCredit } from "../booking-flow/model";
import { clockParts, clockWords, timeWords } from "../lib/clock";
import type { GstOnPrice } from "../lib/gst-price";
import type { ClassLevel } from "../lib/timetable-read";
import { MONTHS } from "../lib/timetable-read";

/*
 * Weekly batches on the business's site (DEC-315, FD-VG6-1A, FD-VG6-2A):
 * what the API serves (`GET public/sites/:siteId/batches`, and the
 * signed-in member's standing through the site's server), and the words
 * the cards and the join sheet say. Pure, so it is tested on its own.
 */

export interface PublicBatch {
    id: string;
    name: string;
    /** The batch's own short line, under its name. Absent from an older API. */
    description?: string | null;
    serviceId: string;
    serviceName: string;
    durationMinutes: number;
    /** 0 Sunday … 6 Saturday, Monday first. */
    days: number[];
    startMinute: number;
    staffName: string | null;
    /** The coach's photo, the class's level and discipline (DEC-318). Absent from an older API. */
    staffPhotoUrl?: string | null;
    level?: ClassLevel | null;
    category?: string | null;
    places: number;
    /** Places left as the business shows them: null kept quiet, 0 Full. */
    placesLeft: number | null;
    full: boolean;
    /** The drop-in price, when shown to visitors. */
    priceCents: number | null;
    currency: string | null;
    gst: GstOnPrice | null;
    pickDays: boolean;
    approval: boolean;
    /** A freed place: emailed and held 12 hours (OFFER), or given straight away; absent reads OFFER. */
    freedPlace?: "OFFER" | "AUTO";
    openForSingles: boolean;
    /** This week's single classes at its time. */
    singles: { startAt: string; date: string; placesLeft: number }[];
}

export interface PublicBatches {
    timezone: string;
    batches: PublicBatch[];
    packs: "NEXT" | "SINGLES";
    skipHours: number;
    /** A single class is free to cancel until then; null or absent: not said. */
    freeCancelHours?: number | null;
    /** The business emails a reminder the day before; absent: not said. */
    remindsDayBefore?: boolean;
}

export interface MemberBatchStanding {
    batchId: string;
    /** Absent from an older API: the account then names no batch. */
    name?: string;
    timezone?: string;
    /** What may pay, the first chosen by default. */
    pays: OfferedCredit[];
    joined: {
        days: number[];
        startsOn: string;
        /** ACTIVE, or PENDING until the business says yes. */
        status: string;
        /** What paid has ended and nothing else can: no class is booked. */
        needsCredit?: boolean;
    } | null;
    position: number | null;
    /** A freed place held for them until then (ISO); null or absent: none. */
    offeredUntil?: string | null;
}

export interface MemberBatches {
    batches: MemberBatchStanding[];
    ended: { name: string; endedOn: string } | null;
    plans: { id: string; name: string; classesPerMonth: number | null }[];
}

export interface BatchJoinBody {
    days: number[];
    startsOn: string;
    pay: "MEMBERSHIP" | "PACK";
    creditId: string;
}

export interface BatchJoined {
    status: "ACTIVE" | "PENDING" | "WAITING";
    booked: number;
    full: string[];
    /** Days with no class: closed, or the coach off. Absent from an older API. */
    closed?: string[];
    position: number | null;
}

/** What leaving a batch, a request or a waitlist led to. */
export interface BatchLeft {
    keptUntil: string;
    /** What was given up: ACTIVE, PENDING, WAITING. Absent from an older API. */
    was?: string;
}

/** What taking a held place led to; PENDING waits for the business's yes. */
export interface BatchTaken {
    booked: number;
    status?: "ACTIVE" | "PENDING";
}

/**
 * What the site hands the batches block on a live site: who is signed in,
 * how to sign in, and its server actions. Absent (the editor, a preview):
 * the cards only.
 */
export interface BatchActions {
    businessName: string;
    customer: SignedInCustomer | null;
    signInOptions: SignInOptions;
    signIn: SignInApi;
    standing: () => Promise<Result<MemberBatches>>;
    join: (
        batchId: string,
        body: BatchJoinBody,
        waitlist: boolean,
    ) => Promise<Result<BatchJoined>>;
    /** The booking page's own credit read and signed-in booking. */
    credit: CreditFor;
    book: (request: SignedInBookRequest) => Promise<Result<BookResult>>;
    /** Take the place held for them; absent: the account's Bookings does it. */
    take?: (batchId: string) => Promise<Result<BatchTaken>>;
    /** Leave a batch they are in; this week's classes stay booked. Absent: no Leave. */
    leave?: (batchId: string) => Promise<Result<BatchLeft>>;
    /** Where memberships are sold. */
    membershipsHref: string;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null;

export function isPublicBatches(v: unknown): v is PublicBatches {
    return (
        isObj(v) &&
        typeof v.timezone === "string" &&
        Array.isArray(v.batches) &&
        v.batches.every(
            (b) =>
                isObj(b) &&
                typeof b.id === "string" &&
                typeof b.name === "string" &&
                Array.isArray(b.days) &&
                typeof b.startMinute === "number" &&
                Array.isArray(b.singles),
        )
    );
}

export function isMemberBatches(v: unknown): v is MemberBatches {
    return isObj(v) && Array.isArray(v.batches) && Array.isArray(v.plans);
}

export function isBatchJoined(v: unknown): v is BatchJoined {
    return isObj(v) && typeof v.status === "string" && Array.isArray(v.full);
}

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const LETTER = ["S", "M", "T", "W", "T", "F", "S"] as const;

/** Monday first, as the boards draw the week. */
export function mondayFirst(days: readonly number[]): number[] {
    return Array.from(new Set(days)).sort(
        (a, b) => ((a + 6) % 7) - ((b + 6) % 7),
    );
}

/** "Mon to Fri", "Mon, Wed and Fri", "Tue and Thu", "Sat". */
export function daysText(days: readonly number[]): string {
    const d = mondayFirst(days);
    if (d.length === 0) return "";
    if (d.length === 1) return DAY[d[0]];
    const pos = d.map((x) => (x + 6) % 7);
    const run = pos.every((p, i) => i === 0 || p === pos[i - 1] + 1);
    const names = d.map((x) => DAY[x]);
    const last = names[names.length - 1];
    if (run && d.length >= 3) return `${names[0]} to ${last}`;
    return `${names.slice(0, -1).join(", ")} and ${last}`;
}

/** M T W T F S S with the batch's days lit. */
export function weekLetters(
    days: readonly number[],
): { day: number; letter: string; on: boolean }[] {
    return [1, 2, 3, 4, 5, 6, 0].map((day) => ({
        day,
        letter: LETTER[day],
        on: days.includes(day),
    }));
}

/** "6:30 am" from minutes after midnight. */
export function timeText(minute: number): string {
    const h = Math.floor(minute / 60);
    const m = minute % 60;
    return clockWords(`${h}:${String(m).padStart(2, "0")}`);
}

/** One length format everywhere (audit finding 15): "60 min". */
export function lengthText(minutes: number): string {
    return `${minutes} min`;
}

export type BatchFilter = "all" | "weekdays" | "weekends";

export function inFilter(days: readonly number[], f: BatchFilter): boolean {
    if (f === "weekdays") return days.some((d) => d >= 1 && d <= 5);
    if (f === "weekends") return days.some((d) => d === 0 || d === 6);
    return true;
}

/** About how many classes a month some weekdays come to (52 weeks / 12). */
export function classesAMonth(days: number): number {
    return Math.round((days * 52) / 12);
}

/** The most days a month's classes allow. */
export function daysThatFit(allowance: number): number {
    let k = 0;
    while (k < 7 && classesAMonth(k + 1) <= allowance) k += 1;
    return k;
}

/**
 * A capped membership's line under the days: past the cap it says so and
 * how many days fit; within it, how many classes the days come to. A
 * batch joined whole (`pickDays` off) has no days to drop.
 */
export function capWords(
    days: number,
    allowance: number | null,
    pickDays = true,
): { over: boolean; text: string } | null {
    if (allowance === null || days === 0) return null;
    const n = classesAMonth(days);
    if (n > allowance) {
        const fit = daysThatFit(allowance);
        if (!pickDays || fit === 0) {
            return {
                over: true,
                text: `This batch is about ${n} classes a month, and your membership has ${allowance}. It covers fewer classes than this batch needs.`,
            };
        }
        return {
            over: true,
            text: `That is about ${n} classes a month, more than the ${allowance} in your membership. Pick ${fit} ${fit === 1 ? "day" : "days"}, or drop in on the others.`,
        };
    }
    return {
        over: false,
        text: `About ${n} classes a month. Your membership has ${allowance}.`,
    };
}

/** "22 Dec" from `2026-12-22`. */
export function shortDate(iso: string): string {
    const d = new Date(`${iso}T12:00:00Z`);
    if (Number.isNaN(d.getTime())) return iso;
    return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** Today in a zone, `YYYY-MM-DD`. */
export function todayIn(zone: string, now: Date): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(now);
}

function plusDays(iso: string, n: number): string {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}

/** This week (from today), next week and in 2 weeks (their Mondays). */
export function startChoices(
    zone: string,
    now: Date,
): { date: string; label: string; sub: string }[] {
    const today = todayIn(zone, now);
    const dow = new Date(`${today}T12:00:00Z`).getUTCDay();
    const nextMonday = plusDays(today, (8 - dow) % 7 || 7);
    return [
        { date: today, label: shortDate(today), sub: "This week" },
        { date: nextMonday, label: shortDate(nextMonday), sub: "Next week" },
        {
            date: plusDays(nextMonday, 7),
            label: shortDate(plusDays(nextMonday, 7)),
            sub: "In 2 weeks",
        },
    ];
}

/**
 * The join button says exactly what happens, or why it can't yet:
 * "Join Mon to Fri from 22 Dec", "Pick at least one day", "Pick up to 2 days".
 */
export function joinLabel(
    days: readonly number[],
    startsOn: string,
    allowance: number | null,
    pickDays = true,
): { label: string; off: boolean } {
    if (days.length === 0) return { label: "Pick at least one day", off: true };
    const cap = capWords(days.length, allowance, pickDays);
    if (cap?.over && allowance !== null) {
        const fit = daysThatFit(allowance);
        if (!pickDays || fit === 0) {
            return { label: "Your membership has too few classes", off: true };
        }
        return {
            label: `Choose up to ${fit} ${fit === 1 ? "day" : "days"}`,
            off: true,
        };
    }
    return {
        label: `Join ${daysText(days)} from ${shortDate(startsOn)}`,
        off: false,
    };
}

/** What a credit says in "Pays with". */
export function payRow(c: OfferedCredit): {
    name: string;
    sub: string;
    tag: string;
} {
    if (c.kind === "PACK") {
        return {
            name: c.name,
            sub: `${c.left} left · use by ${shortDate(c.useBy)}`,
            tag: "1 a class",
        };
    }
    const month = new Intl.DateTimeFormat("en-GB", {
        month: "long",
        timeZone: "UTC",
    }).format(new Date(`${c.resetsOn}T12:00:00Z`).getTime() - 86_400_000);
    return {
        name: c.name,
        sub:
            c.left === null
                ? `Unlimited classes · renews ${shortDate(c.resetsOn)}`
                : `${c.allowance} classes a month · ${c.left} left in ${month}`,
        tag: "Included",
    };
}

/** The done screen's two lines. */
export function doneWords(input: {
    batch: Pick<PublicBatch, "name" | "startMinute">;
    days: readonly number[];
    startsOn: string;
    joined: BatchJoined;
    pay: OfferedCredit;
    businessName: string;
    zone: string;
    /** The business sends a reminder the day before. */
    reminds?: boolean;
    /** The member has an email, so an answer can be emailed. */
    emailed?: boolean;
    now?: Date;
}): { line: string; sub: string } {
    const { batch, joined } = input;
    const first = firstClassOn({
        startsOn: input.startsOn,
        days: input.days,
        startMinute: batch.startMinute,
        zone: input.zone,
        now: input.now ?? new Date(),
        full: noClassOn(joined),
    });
    const line = `${batch.name}, ${daysText(input.days)} at ${timeText(batch.startMinute)}, from ${shortDate(first)}.`;
    if (joined.status === "PENDING") {
        return {
            line,
            sub: `${input.businessName} will say yes or no, and no class is booked until then. ${input.emailed ? "We'll email you their answer." : "Their answer shows here."}`,
        };
    }
    const full = joined.full.map((at) =>
        shortDate(todayIn(input.zone, new Date(at))),
    );
    const closed = (joined.closed ?? []).map((at) =>
        shortDate(todayIn(input.zone, new Date(at))),
    );
    const closedWords =
        closed.length > 0
            ? ` No class on ${[closed.slice(0, -1).join(", "), closed[closed.length - 1]].filter(Boolean).join(" and ")}.`
            : "";
    const fullWords =
        full.length > 0
            ? ` ${full.join(", ")} ${full.length === 1 ? "is" : "are"} full.`
            : "";
    if (joined.booked === 0) {
        return {
            line,
            sub: `Your place is kept. No class is booked yet: each one is booked as its date opens.${closedWords}${fullWords}`,
        };
    }
    const fullLine = `${closedWords}${fullWords && `${fullWords} You're in every other day.`}`;
    if (input.pay.kind === "PACK") {
        return {
            line,
            sub: `Your pack books your next ${input.pay.left} classes in this batch. We'll email you when one is left, so you can top up.${fullLine}`,
        };
    }
    return {
        line,
        sub: `Every class is booked for you and paid with your membership.${input.reminds ? " We'll remind you the day before each one." : ""}${fullLine}`,
    };
}

/** The days a join booked no class on: full, or with no class at all. */
export function noClassOn(
    joined: Pick<BatchJoined, "full" | "closed">,
): string[] {
    return [...joined.full, ...(joined.closed ?? [])];
}

/** Leaving, as its button, its question and its answers say it. */
export function leaveWords(
    was: string,
    name: string,
): { leave: string; ask: string; yes: string; keep: string } {
    if (was === "PENDING") {
        return {
            leave: "Take back my request",
            ask: `Take back your request to join ${name}?`,
            yes: "Yes, take it back",
            keep: "Keep my request",
        };
    }
    if (was === "WAITING") {
        return {
            leave: "Leave the waitlist",
            ask: `Leave the waitlist for ${name}? You lose your place in line.`,
            yes: "Yes, leave",
            keep: "Keep my place",
        };
    }
    return {
        leave: "Leave this batch",
        ask: `Leave ${name}? This week's classes stay booked; the ones after are cancelled.`,
        yes: "Yes, leave",
        keep: "Keep my place",
    };
}

/** What leaving led to: only someone who was in keeps this week's classes. */
export function leftWords(
    was: string,
    keptUntil: string,
    zone: string,
): string {
    if (was === "PENDING") {
        return "You took back your request. No class was booked.";
    }
    if (was === "WAITING") {
        return "You've left the waitlist. No class was booked.";
    }
    const day = new Intl.DateTimeFormat("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: zone,
    }).format(new Date(keptUntil));
    return `You've left this batch. Any class you have until ${day} stays booked.`;
}

/** What joining a full batch's waitlist leads to, as the business chose. */
export function waitlistWords(
    batch: Pick<PublicBatch, "freedPlace"> & { approval?: boolean },
): string {
    if (batch.approval) {
        return batch.freedPlace === "AUTO"
            ? "When a place opens it's kept for you while the business says yes or no."
            : "When a place opens we'll email you and hold it for 12 hours. Take it, and the business says yes or no.";
    }
    return batch.freedPlace === "AUTO"
        ? "When a place opens it's yours, and your classes are booked."
        : "When a place opens we'll email you and hold it for 12 hours, so you can take it.";
}

/** "Tue 23 Dec, 6:30 pm": until when a freed place is held for them. */
export function heldUntilWords(iso: string, zone: string): string {
    const day = new Intl.DateTimeFormat("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: zone,
    }).format(new Date(iso));
    return `${day}, ${timeWords(iso, zone)}`;
}

/** Minutes past midnight of an instant in a zone. */
function minuteIn(zone: string, at: Date): number {
    const { hour, minute } = clockParts(at, zone);
    return hour * 60 + minute;
}

/**
 * The first class a join books, `YYYY-MM-DD`: the first of its days on or
 * after the start week's day, skipping today once its time has passed and
 * any day that was full or had no class. "From 22 Dec" said the week, not the class.
 */
export function firstClassOn(input: {
    startsOn: string;
    days: readonly number[];
    startMinute: number;
    zone: string;
    now: Date;
    full?: readonly string[];
}): string {
    const today = todayIn(input.zone, input.now);
    const fullDays = new Set(
        (input.full ?? []).map((at) => todayIn(input.zone, new Date(at))),
    );
    const from = input.startsOn < today ? today : input.startsOn;
    // As far as a join books ahead, so a long closure is stepped over.
    for (let i = 0; i < 42; i++) {
        const day = plusDays(from, i);
        const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
        if (!input.days.includes(dow) || fullDays.has(day)) continue;
        if (
            day === today &&
            input.startMinute <= minuteIn(input.zone, input.now)
        )
            continue;
        return day;
    }
    return input.startsOn;
}

/** "MO,WE,FR": the batch's days for a calendar's weekly rule. */
const ICS_DAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/**
 * The joined times as one weekly calendar entry (FD-VG6-2A "Add to my
 * calendar"), from the first class, in the business's zone so it keeps
 * its hour across a clock change.
 */
export function batchIcs(input: {
    id: string;
    name: string;
    businessName: string;
    days: readonly number[];
    firstOn: string;
    startMinute: number;
    durationMinutes: number;
    zone: string;
    /** Starts with no class for them ({@link noClassOn}), left out. */
    skip?: readonly string[];
    now?: Date;
}): string {
    const local = (minute: number, day = input.firstOn) => {
        const hh = String(Math.floor(minute / 60) % 24).padStart(2, "0");
        const mm = String(minute % 60).padStart(2, "0");
        return `${day.replace(/-/g, "")}T${hh}${mm}00`;
    };
    const stamp = (input.now ?? new Date())
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "");
    const escape = (s: string) =>
        s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
    const byDay = mondayFirst(input.days)
        .map((d) => ICS_DAY[d])
        .join(",");
    const skipped = (input.skip ?? [])
        .map((at) => todayIn(input.zone, new Date(at)))
        .filter((day) => day > input.firstOn);
    // A class past midnight is left to end at midnight: none do today.
    const end = Math.min(
        input.startMinute + input.durationMinutes,
        24 * 60 - 1,
    );
    return [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Saroh//Batch//EN",
        "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        `UID:batch-${input.id}-${input.firstOn}@bookings.saroh.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=${input.zone}:${local(input.startMinute)}`,
        `DTEND;TZID=${input.zone}:${local(end)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
        ...skipped.map(
            (day) =>
                `EXDATE;TZID=${input.zone}:${local(input.startMinute, day)}`,
        ),
        `SUMMARY:${escape(`${input.name} · ${input.businessName}`)}`,
        "END:VEVENT",
        "END:VCALENDAR",
        "",
    ].join("\r\n");
}

/**
 * "Signed in · Coached strength, unlimited classes" (FD-VG6-1A): the
 * membership the batches can be joined with, or null.
 */
export function signedInPlan(
    data: MemberBatches,
): { name: string; words: string | null } | null {
    for (const b of data.batches) {
        const m = b.pays.find((p) => p.kind === "MEMBERSHIP");
        if (m?.kind !== "MEMBERSHIP") continue;
        const words =
            m.allowance === null
                ? "unlimited classes"
                : `${m.allowance} ${m.allowance === 1 ? "class" : "classes"} a month`;
        // A plan named "Unlimited" isn't said twice.
        const said = m.allowance === null && /unlimited/i.test(m.name);
        return { name: m.name, words: said ? null : words };
    }
    return null;
}
