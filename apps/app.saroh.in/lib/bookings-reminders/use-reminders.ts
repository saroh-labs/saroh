"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { useOrgId } from "@/lib/query/org";

import type { ReminderSettingsView } from "./queries";
import { remindersRead } from "./queries";

/** Bookings › Reminders, for the open business (DEC-314, DEC-259). */
export function useReminders() {
    return useQuery(remindersRead.options(useOrgId(), {}));
}

/** Put a view the save answered with, or a change before it lands. */
export function useRemindersPut(): (view: ReminderSettingsView) => void {
    const qc = useQueryClient();
    const orgId = useOrgId();
    return useCallback(
        (view) =>
            qc.setQueryData(remindersRead.options(orgId, {}).queryKey, view),
        [qc, orgId],
    );
}
