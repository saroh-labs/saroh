/*
 * Batches as the API answers them (DEC-315,
 * `apps/api.saroh.in/src/modules/batches/batches.service.ts`).
 */

export type PlacesLeft = "ALWAYS" | "FEW" | "NEVER";
/** When a place frees up: email and hold it 12 hours, or add the next straight away. */
export type FreedPlace = "OFFER" | "AUTO";

export interface BatchOwn {
    placesLeft: string | null;
    pickDays: boolean | null;
    approval: boolean | null;
    freedPlace: string | null;
}

/** A batch's short line on the site's cards: the API's limit. */
export const BATCH_DESCRIPTION_MAX = 140;

export interface BatchRow {
    id: string;
    name: string;
    /** Its own short line on the site's cards; null: none said. */
    description: string | null;
    serviceId: string;
    serviceName: string;
    durationMinutes: number;
    capacity: number;
    days: number[];
    startMinute: number;
    staffId: string | null;
    staffName: string | null;
    places: number;
    joined: number;
    waiting: number;
    pending: number;
    singlesThisWeek: number;
    openForSingles: boolean;
    status: "ACTIVE" | "STOPPED";
    own: BatchOwn;
    plans: { id: string; name: string }[];
}

export interface BatchPlanTick {
    id: string;
    name: string;
    classesPerMonth: number | null;
    everyClass: boolean;
    /** Classes it includes whole, every batch of them with it. */
    serviceIds: string[];
}

export interface BatchesView {
    timezone: string;
    batches: BatchRow[];
    classes: {
        id: string;
        name: string;
        durationMinutes: number;
        capacity: number;
    }[];
    staff: { id: string; name: string }[];
    plans: BatchPlanTick[];
    suggestion: {
        serviceId: string;
        serviceName: string;
        startMinute: number;
        days: number[];
    } | null;
    canEdit: boolean;
}

export interface BatchDetail {
    batch: BatchRow;
    timezone: string;
    joined: {
        id: string;
        contactId: string;
        name: string;
        joinedOn: string;
        days: number[];
        pays: string;
        /** What paid has ended and nothing else can: no class is booked. */
        needsCredit: boolean;
        status: "ACTIVE" | "PENDING";
    }[];
    /** Where a person joins it on the site; null: no page shows batches. */
    joinUrl: string | null;
    singles: {
        bookingId: string;
        contactId: string | null;
        name: string;
        startAt: string;
        paidWith: string | null;
        email: string | null;
    }[];
    waiting: {
        id: string;
        contactId: string;
        name: string;
        since: string;
        /** A freed place emailed to them, held until then; null waiting. */
        heldUntil: string | null;
    }[];
    weeks: { week: string; average: number }[];
    canEdit: boolean;
}

export interface BatchCheck {
    booked: number;
    busy: { day: number; what: string }[];
}

export interface BatchInput {
    serviceId?: string;
    name?: string;
    description?: string | null;
    days?: number[];
    startMinute?: number;
    staffId?: string | null;
    places?: number;
    openForSingles?: boolean;
    planIds?: string[];
    placesLeft?: string | null;
    pickDays?: boolean | null;
    approval?: boolean | null;
    freedPlace?: string | null;
}

export interface BatchRules {
    placesLeft: PlacesLeft;
    dropInPrice: boolean;
    pickDays: boolean;
    approval: boolean;
    packs: "NEXT" | "SINGLES";
    singlesFill: boolean;
    skipHours: number;
    aheadWeeks: number;
    freedPlace: FreedPlace;
}

export interface BatchSettingsView extends BatchRules {
    canEdit: boolean;
    batches: {
        id: string;
        name: string;
        own: BatchOwn;
        days: number[];
        startMinute: number;
        durationMinutes: number;
        staffName: string | null;
    }[];
}

export type ClassAccess = "NONE" | "ALL" | "CHOSEN";

export interface PlanAccessView {
    access: ClassAccess | null;
    classesPerMonth: number | null;
    serviceIds: string[];
    batchIds: string[];
    classes: { id: string; name: string }[];
    batches: { id: string; name: string }[];
    canEdit: boolean;
}
