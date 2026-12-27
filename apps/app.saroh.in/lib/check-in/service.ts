import type { CrmResult } from "@/lib/api/http";
import { destroy, getJson, mutate, orgBase } from "@/lib/api/http";

import type {
    CheckInLook,
    CheckInRules,
    CheckInSettingsView,
    CheckInToday,
    PersonOptions,
    VisitsOfContact,
} from "./types";

/*
 * Check-in's API calls (DEC-313), server-only through `apiFetch`: the
 * settings, Today, marks by hand and a person's visits.
 */

async function read<T>(path: string): Promise<T | null> {
    const base = await orgBase();
    if (!base) return null;
    return getJson<T>(`${base}/check-in${path}`);
}

export function readCheckInSettings(): Promise<CheckInSettingsView | null> {
    return read<CheckInSettingsView>("/settings");
}

export function readCheckInToday(): Promise<CheckInToday | null> {
    return read<CheckInToday>("/today");
}

export function readPersonOptions(
    contactId: string,
): Promise<PersonOptions | null> {
    return read<PersonOptions>(`/people/${encodeURIComponent(contactId)}`);
}

export function readContactVisits(
    contactId: string,
    all: boolean,
): Promise<VisitsOfContact | null> {
    return read<VisitsOfContact>(
        `/contacts/${encodeURIComponent(contactId)}/visits${all ? "?all=1" : ""}`,
    );
}

export type CheckInChange = Partial<CheckInRules> & { look?: CheckInLook };

export function saveCheckInSettings(
    change: CheckInChange,
): Promise<CrmResult<CheckInSettingsView>> {
    return mutate<CheckInSettingsView>(
        "/check-in/settings",
        "PATCH",
        change,
        "Couldn't save. Check your connection and try again.",
    );
}

/** "Print a new poster": a new key; posters printed before stop working. */
export function newCheckInPoster(): Promise<CrmResult<CheckInSettingsView>> {
    return mutate<CheckInSettingsView>(
        "/check-in/settings/new-poster",
        "POST",
        {},
        "Couldn't make a new poster. Try again.",
    );
}

export function markBooking(
    bookingId: string,
    outcome: "ATTENDED" | "NO_SHOW" | null,
): Promise<CrmResult<{ bookingId: string; outcome: string | null }>> {
    return mutate(
        `/check-in/bookings/${encodeURIComponent(bookingId)}/mark`,
        "POST",
        { outcome },
        "Didn't save. Try again.",
    );
}

/** Undo a class joined at the desk: that booking goes, its credit is back. */
export function undoJoinedClass(
    bookingId: string,
): Promise<CrmResult<{ bookingId: string }>> {
    return mutate(
        `/check-in/bookings/${encodeURIComponent(bookingId)}/undo-join`,
        "POST",
        {},
        "Didn't save. Try again.",
    );
}

export interface HandCheckIn {
    contactId: string;
    bookingId?: string;
    /** `uses`: what the sheet said pays, its id or "none". */
    join?: { serviceId: string; startAt: string; uses?: string };
}

export function checkInByHand(
    input: HandCheckIn,
): Promise<CrmResult<{ visitId: string | null; bookingId: string | null }>> {
    return mutate("/check-in/visits", "POST", input, "Didn't save. Try again.");
}

export function removeVisit(visitId: string): Promise<CrmResult<unknown>> {
    return destroy(
        `/check-in/visits/${encodeURIComponent(visitId)}`,
        "Didn't save. Try again.",
    );
}
