"use client";

import { useQuery } from "@tanstack/react-query";

import { bookingsKeys } from "@/lib/bookings/queries";
import { contactsKeys } from "@/lib/contacts/queries";
import { useOrgId } from "@/lib/query/org";
import { useActionMutation } from "@/lib/query/use-action-mutation";

import {
    checkInPerson,
    markPresent,
    newPoster,
    saveCheckIn,
    undoJoin,
    undoVisit,
} from "./actions";
import {
    checkInKeys,
    checkInSettingsRead,
    checkInTodayRead,
    contactVisitsRead,
    personOptionsRead,
} from "./queries";

export function useCheckInSettings() {
    return useQuery(checkInSettingsRead.options(useOrgId(), {}));
}

/** Today at the desk: read again every 30 s, so new scans arrive. */
export function useCheckInToday() {
    return useQuery({
        ...checkInTodayRead.options(useOrgId(), {}),
        refetchInterval: 30_000,
    });
}

export function usePersonOptions(contactId: string | null) {
    return useQuery({
        ...personOptionsRead.options(useOrgId(), {
            contactId: contactId ?? "",
        }),
        enabled: !!contactId,
    });
}

export function useContactVisits(contactId: string, all: boolean) {
    return useQuery(
        contactVisitsRead.options(useOrgId(), {
            contactId,
            all: all ? "1" : "0",
        }),
    );
}

export function useSaveCheckIn() {
    const orgId = useOrgId();
    return useActionMutation(saveCheckIn, {
        invalidates: [checkInKeys(orgId)],
    });
}

export function useNewPoster() {
    const orgId = useOrgId();
    return useActionMutation(newPoster, {
        invalidates: [checkInKeys(orgId)],
    });
}

/** A mark changes Today, the person's visits, the diary and their page. */
function useMarkKeys() {
    const orgId = useOrgId();
    return [checkInKeys(orgId), bookingsKeys(orgId), contactsKeys(orgId)];
}

export function useMarkPresent() {
    return useActionMutation(markPresent, { invalidates: useMarkKeys() });
}

export function useCheckInPerson() {
    return useActionMutation(checkInPerson, { invalidates: useMarkKeys() });
}

export function useUndoJoin() {
    return useActionMutation(undoJoin, { invalidates: useMarkKeys() });
}

export function useUndoVisit() {
    return useActionMutation(undoVisit, { invalidates: useMarkKeys() });
}
