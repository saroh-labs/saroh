import "server-only";

import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type { ReminderSettingsView } from "./queries";
import { remindersRead } from "./queries";
import { readReminders } from "./service";

/** Who may read Bookings › Reminders: `booking:read`, as the API asks. */
export async function mayReadReminders(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "booking:read");
}

type NoAsk = Parameters<typeof remindersRead.options>[1];

export const remindersServer: ServerRead<NoAsk, ReminderSettingsView> = {
    read: remindersRead,
    service: readReminders,
};
