import "server-only";

import { getJson, mutate, orgBase } from "@/lib/api/http";

import type { ReminderChange, ReminderSettingsView } from "./queries";

/** Bookings › Reminders (DEC-314): reads `booking:read`, changes `service:write`. */
const PATH = "/booking-reminders";

export async function readReminders(): Promise<ReminderSettingsView | null> {
    const base = await orgBase();
    return base ? getJson<ReminderSettingsView>(`${base}${PATH}`) : null;
}

export const saveRemindersApi = (change: ReminderChange) =>
    mutate<ReminderSettingsView>(
        PATH,
        "PATCH",
        change,
        "Couldn't save. Check your connection and try again.",
    );
