import type { Prisma } from "@saroh/database";

import { hourWords } from "../communications/overdue-timing";

/**
 * What a business's booking reminders let members do and show (DEC-312,
 * DEC-314, boards FD-VG3-3 and FD-VG3-1B). Pure, as `overdue-timing.ts` is:
 * the choices, their defaults (the boards' Recommended picks, so a business
 * that changes nothing gets the designs as drawn), the checks and the read.
 *
 * The business's choice is its `BookingReminderSettings` row, written the
 * first time it changes one. The free-cancel time is `BookingRules`'s
 * (`freeCancelHours`), and each reminder's on/off is its notice switch
 * (`REMINDER_DAY_BEFORE`, `REMINDER_SOON`, `notice-settings.ts`).
 */

export const REMINDER_LINKS = ["LINK", "CODE"] as const;
export type ReminderLinks = (typeof REMINDER_LINKS)[number];

export const AFTER_FREE_CANCEL = ["FREE_UP", "HIDE"] as const;
export type AfterFreeCancel = (typeof AFTER_FREE_CANCEL)[number];

export const REMINDER_CHANNELS = ["EMAIL", "WHATSAPP", "BOTH"] as const;
export type ReminderChannel = (typeof REMINDER_CHANNELS)[number];

/** The sending hours on offer: 6 am to 10 pm, 7 to 9, 8 to 8. */
export const SENDING_HOURS = [
    { fromHour: 6, untilHour: 22 },
    { fromHour: 7, untilHour: 21 },
    { fromHour: 8, untilHour: 20 },
] as const;

/** The free-cancel times on offer, in hours before the start. */
export const FREE_CANCEL_HOURS = [2, 6, 12, 24] as const;
export const RECOMMENDED_FREE_CANCEL_HOURS = 12;

/** "A line you write": one short line. */
export const OWN_LINE_MAX = 160;

export interface ReminderSettings {
    links: ReminderLinks;
    afterFreeCancel: AfterFreeCancel;
    showAddress: boolean;
    showCoach: boolean;
    showOwnLine: boolean;
    ownLine: string | null;
    stopLink: boolean;
    dayBeforeChannel: ReminderChannel;
    soonChannel: ReminderChannel;
    endingChannel: ReminderChannel;
    fromHour: number;
    untilHour: number;
    dayBeforeClasses: boolean;
    dayBeforeOneToOne: boolean;
    soonClasses: boolean;
    soonOneToOne: boolean;
}

/** The Recommended picks on the boards. */
export const DEFAULT_REMINDER_SETTINGS: Readonly<ReminderSettings> = {
    links: "LINK",
    afterFreeCancel: "FREE_UP",
    showAddress: true,
    showCoach: true,
    showOwnLine: true,
    ownLine: null,
    stopLink: true,
    dayBeforeChannel: "BOTH",
    soonChannel: "BOTH",
    endingChannel: "EMAIL",
    fromHour: 7,
    untilHour: 21,
    dayBeforeClasses: true,
    dayBeforeOneToOne: true,
    soonClasses: true,
    soonOneToOne: true,
};

const SETTING_KEYS = Object.keys(
    DEFAULT_REMINDER_SETTINGS,
) as (keyof ReminderSettings)[];

const BOOLEAN_KEYS = SETTING_KEYS.filter(
    (k) => typeof DEFAULT_REMINDER_SETTINGS[k] === "boolean",
);

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
    typeof v === "string" && (list as readonly string[]).includes(v);

/**
 * A change, checked and merged onto the current choice, or what is wrong
 * with it in the merchant's words. Unknown keys are refused, so a typo
 * never saves silently.
 */
export function mergeReminderSettings(
    current: ReminderSettings,
    patch: Record<string, unknown>,
): { settings: ReminderSettings } | { problem: string; field: string } {
    const next: ReminderSettings = { ...current };
    for (const [key, value] of Object.entries(patch)) {
        if (value === undefined) continue;
        if (!(SETTING_KEYS as string[]).includes(key)) {
            return { problem: "That isn't a reminder setting.", field: key };
        }
        const k = key as keyof ReminderSettings;
        if ((BOOLEAN_KEYS as string[]).includes(k)) {
            if (typeof value !== "boolean") {
                return { problem: "Choose on or off.", field: key };
            }
            (next as unknown as Record<string, unknown>)[k] = value;
            continue;
        }
        switch (k) {
            case "links":
                if (!oneOf(REMINDER_LINKS, value)) {
                    return { problem: "Choose how links open.", field: key };
                }
                next.links = value;
                break;
            case "afterFreeCancel":
                if (!oneOf(AFTER_FREE_CANCEL, value)) {
                    return {
                        problem: "Choose what happens after that.",
                        field: key,
                    };
                }
                next.afterFreeCancel = value;
                break;
            case "dayBeforeChannel":
            case "soonChannel":
            case "endingChannel":
                if (!oneOf(REMINDER_CHANNELS, value)) {
                    return {
                        problem: "Choose email, WhatsApp or both.",
                        field: key,
                    };
                }
                next[k] = value;
                break;
            case "ownLine": {
                if (value !== null && typeof value !== "string") {
                    return { problem: "Write one short line.", field: key };
                }
                const line = (value ?? "").replace(/\s+/g, " ").trim();
                if (line.length > OWN_LINE_MAX) {
                    return {
                        problem: `Keep it under ${OWN_LINE_MAX} characters.`,
                        field: key,
                    };
                }
                next.ownLine = line === "" ? null : line;
                break;
            }
            case "fromHour":
            case "untilHour":
                if (typeof value !== "number" || !Number.isInteger(value)) {
                    return { problem: "Choose sending hours.", field: key };
                }
                next[k] = value;
                break;
        }
    }
    if (
        !SENDING_HOURS.some(
            (h) =>
                h.fromHour === next.fromHour && h.untilHour === next.untilHour,
        )
    ) {
        return {
            problem: "Choose one of the sending hours on offer.",
            field: "fromHour",
        };
    }
    return { settings: next };
}

/** Anything that can read the settings: `prisma` or a transaction. */
export type ReminderSettingsReader = Pick<
    Prisma.TransactionClient,
    "bookingReminderSettings"
>;

/** The business's choice: its row, else the defaults. */
export async function reminderSettings(
    tx: ReminderSettingsReader,
    organizationId: string,
): Promise<ReminderSettings> {
    const row = await tx.bookingReminderSettings.findUnique({
        where: { organizationId },
    });
    if (!row) return { ...DEFAULT_REMINDER_SETTINGS };
    const out = { ...DEFAULT_REMINDER_SETTINGS };
    for (const k of SETTING_KEYS) {
        (out as unknown as Record<string, unknown>)[k] = row[k];
    }
    // A value the CHECK let through but this code doesn't know reads as the
    // default, never as something else.
    if (!oneOf(REMINDER_LINKS, out.links)) out.links = "LINK";
    if (!oneOf(AFTER_FREE_CANCEL, out.afterFreeCancel)) {
        out.afterFreeCancel = "FREE_UP";
    }
    for (const c of [
        "dayBeforeChannel",
        "soonChannel",
        "endingChannel",
    ] as const) {
        if (!oneOf(REMINDER_CHANNELS, out[c])) {
            out[c] = DEFAULT_REMINDER_SETTINGS[c];
        }
    }
    return out;
}

/** Whether a channel choice sends the email, and the WhatsApp copy. */
export function channelSends(channel: ReminderChannel): {
    email: boolean;
    whatsapp: boolean;
} {
    return {
        email: channel !== "WHATSAPP",
        whatsapp: channel !== "EMAIL",
    };
}

/** The 2-hour reminder's line: "Only between 7 am and 9 pm". */
export function reminderHoursSays(s: ReminderHours): string {
    return `Only between ${hourWords(s.fromHour)} and ${hourWords(s.untilHour)}`;
}

type ReminderHours = Pick<ReminderSettings, "fromHour" | "untilHour">;

/**
 * How a customer notice goes, as the business chose (DEC-314): the two
 * reminders and membership ending have a channel each, and the reminders
 * a "Stop reminder emails" link; every other notice goes both ways, with
 * its stop link.
 */
export async function noticeChannel(
    tx: ReminderSettingsReader,
    organizationId: string,
    kind: string,
): Promise<{ email: boolean; whatsapp: boolean; stopLink: boolean }> {
    const key =
        kind === "BOOKING_REMINDER"
            ? "dayBeforeChannel"
            : kind === "BOOKING_REMINDER_SOON"
              ? "soonChannel"
              : kind === "MEMBERSHIP_ENDING"
                ? "endingChannel"
                : null;
    if (!key) return { email: true, whatsapp: true, stopLink: true };
    const s = await reminderSettings(tx, organizationId);
    return {
        ...channelSends(s[key]),
        stopLink: key === "endingChannel" ? true : s.stopLink,
    };
}
