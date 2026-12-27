import type {
    ReminderChange,
    ReminderChannel,
    ReminderSettings,
} from "@/lib/bookings-reminders/queries";

/** Bookings › Reminders' words and choices (board FD-VG3-3). Pure. */

export const CHANNEL_WORDS: Record<ReminderChannel, string> = {
    EMAIL: "Email",
    WHATSAPP: "WhatsApp",
    BOTH: "Both",
};

export const FREE_CANCEL_CHOICES = [2, 6, 12, 24].map((h) => ({
    value: String(h),
    label: `${h} h`,
}));

export const HOURS_CHOICES = [
    { value: "6-22", label: "6 am to 10 pm", fromHour: 6, untilHour: 22 },
    { value: "7-21", label: "7 am to 9 pm", fromHour: 7, untilHour: 21 },
    { value: "8-20", label: "8 am to 8 pm", fromHour: 8, untilHour: 20 },
] as const;

export function hoursKey(s: Pick<ReminderSettings, "fromHour" | "untilHour">) {
    return `${s.fromHour}-${s.untilHour}`;
}

export function hourWords(h: number): string {
    if (h === 0 || h === 24) return "midnight";
    if (h === 12) return "noon";
    return h < 12 ? `${h} am` : `${h - 12} pm`;
}

const ON_OFF: Partial<Record<keyof ReminderSettings, string>> = {
    showAddress: "Address and map link",
    showCoach: "Coach's name",
    showOwnLine: "Your own line",
    stopLink: "Stop reminders link",
};

const MESSAGE: Partial<Record<keyof ReminderSettings, string>> = {
    dayBeforeChannel: "Day before",
    soonChannel: "2 hours before",
    endingChannel: "Membership ending",
};

/** The toast after a change: "Coach's name off. Saved." */
export function savedWords(patch: ReminderChange): string {
    const [key, value] = Object.entries(patch)[0] ?? [];
    const k = key as keyof ReminderChange | undefined;
    if (k === "freeCancelHours") {
        return `Free to move or cancel until ${String(value)} hours before. Saved.`;
    }
    if (k === "links") {
        return value === "LINK"
            ? "Links open without sign-in. Saved."
            : "Links ask for a sign-in code. Saved.";
    }
    if (k === "afterFreeCancel") {
        return value === "FREE_UP"
            ? "After that: free up the place anyway. Saved."
            : "After that: Cancel is hidden. Saved.";
    }
    if (k === "fromHour" || k === "untilHour") {
        return `Sending hours ${hourWords(Number(patch.fromHour))} to ${hourWords(Number(patch.untilHour))}. Saved.`;
    }
    if (k === "ownLine") return "Your line saved.";
    if (k && k in ON_OFF)
        return `${ON_OFF[k as keyof ReminderSettings]} ${value ? "on" : "off"}. Saved.`;
    if (k && k in MESSAGE) {
        const ch = value as ReminderChannel;
        const how =
            ch === "BOTH"
                ? "email and WhatsApp"
                : CHANNEL_WORDS[ch].replace("Email", "email");
        return `${MESSAGE[k as keyof ReminderSettings]}: ${how}. Saved.`;
    }
    return "Saved.";
}
