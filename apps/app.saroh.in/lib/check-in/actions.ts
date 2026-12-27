"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import type { CheckInChange, HandCheckIn } from "./service";
import {
    checkInByHand,
    markBooking,
    newCheckInPoster,
    removeVisit,
    saveCheckInSettings,
    undoJoinedClass,
} from "./service";

/*
 * Check-in's writes (DEC-313), each run as the business the tab has open
 * (`writeAsOrg`). The API checks the role and the business's rules on
 * every one.
 */

export async function saveCheckIn(change: CheckInChange, orgId: string) {
    return writeAsOrg(orgId, () => saveCheckInSettings(change));
}

export async function newPoster(_input: null, orgId: string) {
    return writeAsOrg(orgId, () => newCheckInPoster());
}

export async function markPresent(
    input: { bookingId: string; outcome: "ATTENDED" | "NO_SHOW" | null },
    orgId: string,
) {
    return writeAsOrg(orgId, () => markBooking(input.bookingId, input.outcome));
}

export async function checkInPerson(input: HandCheckIn, orgId: string) {
    return writeAsOrg(orgId, () => checkInByHand(input));
}

export async function undoJoin(input: { bookingId: string }, orgId: string) {
    return writeAsOrg(orgId, () => undoJoinedClass(input.bookingId));
}

export async function undoVisit(input: { visitId: string }, orgId: string) {
    return writeAsOrg(orgId, () => removeVisit(input.visitId));
}
