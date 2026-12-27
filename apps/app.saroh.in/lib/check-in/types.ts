/*
 * What the API answers for check-in (DEC-313): the shapes of
 * `apps/api.saroh.in/src/modules/check-in`. Client-safe.
 */

import type { BookingPay } from "@/lib/services/money-answer";

export type Marks = "HOUR" | "VISITS" | "ASK";
export type WhoMarks = "STAFF" | "ADMINS" | "SCAN";
export type Credits = "JOIN" | "NEVER";
export type MemberEmail = "NONE" | "WRONG" | "EVERY";
export type OwnerNotice = "APP" | "DAILY" | "EACH";
export type Ended = "FLAG" | "REFUSE";

export interface CheckInRules {
    poster: boolean;
    ownCode: boolean;
    byHand: boolean;
    kiosk: boolean;
    marks: Marks;
    windowBefore: number;
    windowAfter: number;
    whoMarks: WhoMarks;
    credits: Credits;
    memberEmail: MemberEmail;
    ownerNotice: OwnerNotice;
    ended: Ended;
}

export type PosterStyle = "brand" | "plain" | "kiosk";

export interface CheckInLook {
    poster: {
        style: PosterStyle;
        size: "A4" | "A5";
        headline: string;
        howItWorks: string;
        noPhone: string;
        showLogo: boolean;
        showPhoto: boolean;
        showAddress: boolean;
        showNoPhone: boolean;
    };
    scanPage: {
        greeting: boolean;
        classToday: boolean;
        daysLeft: boolean;
        visitsThisMonth: boolean;
        messageOn: boolean;
        message: string;
    };
}

export interface CheckInSettingsView extends CheckInRules {
    look: CheckInLook;
    posterKey: string;
    tabletKey: string;
    canEdit: boolean;
    /** Where the site opens, and whether it is live; an older API omits it. */
    site?: { origin: string; live: boolean };
}

/** The business's site look, for the poster and the scan page (DEC-313). */
export interface PosterBrand {
    /** The site's `--site-*` custom properties. */
    variables: Record<string, string>;
    /** The site's look (DEC-172); null is Classic. */
    look: string | null;
    logoUrl: string | null;
    /** The home page hero's photo, for the poster's photo strip. */
    photoUrl: string | null;
}

/** The settings screen's read: the settings and where the poster points. */
export interface CheckInSettingsRead {
    settings: CheckInSettingsView;
    /** The site's address (`https://ironworks.saroh.app`), or null when not known. */
    origin: string | null;
    business: string;
    /** The site's look; null with no site, or none this person can read. */
    brand?: PosterBrand | null;
    /**
     * Whether the site is live: the poster's page is on it, so an
     * unpublished site's poster finds nothing. Null when not known.
     */
    siteLive?: boolean | null;
}

export type Standing =
    | { kind: "MEMBERSHIP"; name: string; renewsOn: string; daysLeft: number }
    | { kind: "PACK"; name: string; left: number }
    | { kind: "PAUSED"; name: string; until: string | null }
    | { kind: "ENDED"; name: string; endedOn: string }
    | { kind: "NONE" };

export type VisitHow = "QR" | "MEMBER_CODE" | "STAFF" | "KIOSK";

export interface TodayRow {
    bookingId: string | null;
    visitId: string | null;
    contactId: string | null;
    name: string;
    standing: Standing | null;
    state: "in" | "no" | "none";
    at: string | null;
    how: VisitHow | null;
    markedBy: string | null;
    flagged: boolean;
    /** A plan ended or paused now, with the class not paid for. */
    warn?: "ENDED" | "PAUSED" | null;
    /** Not paid for or answered yet: it can't be marked until it is. */
    waiting?: boolean;
    /** The one payment word (DEC-272), as Calendar says it. */
    pay?: BookingPay["word"];
}

export interface TodayClass {
    key: string;
    serviceId: string;
    name: string;
    startAt: string;
    endAt: string;
    staffName: string | null;
    rows: TodayRow[];
}

export interface CheckInToday {
    date: string;
    now: string;
    timezone: string;
    classes: TodayClass[];
    visits: TodayRow[];
    notices: {
        contactId: string;
        name: string;
        at: string;
        endedOn: string | null;
        plan: string | null;
        /** Paused, not ended, and until when. */
        paused?: { until: string | null } | null;
    }[];
    can?: { mark: boolean; byHand: boolean; takePayment: boolean };
}

export interface PersonOptions {
    contactId: string;
    name: string;
    standing: Standing;
    booked: { bookingId: string; name: string; startAt: string }[];
    classes: {
        serviceId: string;
        name: string;
        startAt: string;
        placesLeft: number;
        free?: boolean;
        /** What joining it really uses; null: nothing. An older API omits it. */
        credit?: {
            kind: "PACK" | "MEMBERSHIP";
            id: string;
            name: string;
            left: number | null;
        } | null;
        /** Why this role can't join them on it. */
        refusal?: string | null;
    }[];
    joinUsesCredit: boolean;
    alreadyInAt: string | null;
}

export interface VisitLine {
    key: string;
    at: string;
    kind: "class" | "visit";
    name: string | null;
    how: VisitHow | null;
    by: string | null;
    state: "came" | "no" | "notmarked";
}

export interface VisitsOfContact {
    lastCameAt: string | null;
    last30: number;
    total: number;
    firstAt: string | null;
    classes: { came: number; no: number; notMarked: number };
    weeks: number[];
    lines: VisitLine[];
    more: boolean;
}
