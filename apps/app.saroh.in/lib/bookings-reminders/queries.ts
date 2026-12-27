import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";

/**
 * Bookings › Reminders' read (DEC-312, DEC-314, DEC-259). Client-safe: key
 * and route; the service is paired in `access.ts`.
 */

export type ReminderLinks = "LINK" | "CODE";
export type AfterFreeCancel = "FREE_UP" | "HIDE";
export type ReminderChannel = "EMAIL" | "WHATSAPP" | "BOTH";

export interface ReminderSettings {
    links: ReminderLinks;
    afterFreeCancel: AfterFreeCancel;
    showAddress: boolean;
    showCoach: boolean;
    showOwnLine: boolean;
    ownLine: string | null;
    stopLink: boolean;
    dayBeforeChannel: ReminderChannel;
    soonChannel: ReminderChannel;
    endingChannel: ReminderChannel;
    fromHour: number;
    untilHour: number;
    dayBeforeClasses: boolean;
    dayBeforeOneToOne: boolean;
    soonClasses: boolean;
    soonOneToOne: boolean;
}

export interface ReminderSettingsView {
    settings: ReminderSettings;
    recommended: ReminderSettings & { freeCancelHours: number };
    freeCancelHours: number | null;
    reminders: { dayBefore: boolean; soon: boolean };
    email: { connected: boolean };
    whatsapp: { connected: boolean };
    preview: {
        business: string;
        address: string | null;
        coach: string | null;
        /** The email's sample details with these choices; absent from an older API. */
        details?: Record<string, string>;
    };
    hasServices: boolean;
    stats: { sent: number; moved: number; cancelledInTime: number };
    canChange: boolean;
}

/** One change: any setting, or the free-cancel rule. */
export type ReminderChange = Partial<ReminderSettings> & {
    freeCancelHours?: number;
};

export const remindersKeys = (orgId: string): DomainKey =>
    domainKey("booking-reminders", orgId);

export const remindersRead = defineRead<ReminderSettingsView>()({
    key: (orgId) => domainKey("booking-reminders", orgId, "view"),
    route: { path: "/api/bookings/reminders", params: {} },
    tier: "settings",
});
