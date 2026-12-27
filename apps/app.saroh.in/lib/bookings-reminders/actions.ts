"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import type { ReminderChange } from "./queries";
import { saveRemindersApi } from "./service";

/**
 * One change on Bookings › Reminders (DEC-314), from its React Query
 * screen with the tab's business last (DEC-259). Thin: the API decides who
 * may (`service:write`) and what is on offer.
 */
export async function saveReminders(change: ReminderChange, orgId: string) {
    return writeAsOrg(orgId, () => saveRemindersApi(change));
}
