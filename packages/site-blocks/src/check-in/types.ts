/* The member's scan page's shapes (DEC-313), as the API answers them. */

export type ScanState =
    | "class"
    | "visit"
    | "ended"
    | "refused"
    | "notmember"
    | "already"
    | "ask"
    | "off"
    | "old";

export interface ScanClass {
    bookingId: string;
    name: string;
    startAt: string;
    staffName: string | null;
}

export type Standing =
    | { kind: "MEMBERSHIP"; name: string; renewsOn: string; daysLeft: number }
    | { kind: "PACK"; name: string; left: number }
    | { kind: "PAUSED"; name: string; until: string | null }
    | { kind: "ENDED"; name: string; endedOn: string }
    | { kind: "NONE" };

export interface ScanPageWords {
    greeting: boolean;
    classToday: boolean;
    daysLeft: boolean;
    visitsThisMonth: boolean;
    messageOn: boolean;
    message: string;
}

export interface ScanAnswer {
    state: ScanState;
    business: string;
    firstName: string | null;
    timezone: string;
    at: string | null;
    class: ScanClass | null;
    choices: ScanClass[];
    standing: Standing | null;
    visitsThisMonth: number | null;
    page: ScanPageWords;
}

export interface ScanKeys {
    k?: string;
    t?: string;
}

export type CheckInResult =
    | { ok: true; answer: ScanAnswer }
    | { ok: false; reason: "offline" | "signed-out" | "busy" | "test-release" };
