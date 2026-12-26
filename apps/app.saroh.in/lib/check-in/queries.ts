import { z } from "zod";

import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";

import type {
    CheckInSettingsRead,
    CheckInToday,
    PersonOptions,
    VisitsOfContact,
} from "./types";

/**
 * Check-in's reads (DEC-259, DEC-313). One domain: a mark on Today shows on
 * the person's visits too. Client-safe; the services are paired in
 * `access.ts`.
 */
export const checkInKeys = (orgId: string): DomainKey =>
    domainKey("check-in", orgId);

const ID = z.string().regex(/^[\w-]{1,64}$/);

export const checkInSettingsRead = defineRead<CheckInSettingsRead>()({
    key: (orgId) => domainKey("check-in", orgId, "settings"),
    route: { path: "/api/check-in/settings", params: {} },
    tier: "settings",
});

export const checkInTodayRead = defineRead<CheckInToday>()({
    key: (orgId) => domainKey("check-in", orgId, "today"),
    route: { path: "/api/check-in/today", params: {} },
    tier: "live",
});

export const personOptionsRead = defineRead<PersonOptions>()({
    key: (orgId, { contactId }) =>
        domainKey("check-in", orgId, "person", contactId),
    route: {
        path: "/api/check-in/people/[contactId]",
        params: { contactId: ID },
    },
    tier: "live",
});

export const contactVisitsRead = defineRead<VisitsOfContact>()({
    key: (orgId, ask) => domainKey("check-in", orgId, "visits", ask),
    route: {
        path: "/api/check-in/visits/[contactId]",
        params: { contactId: ID, all: z.enum(["0", "1"]) },
    },
    tier: "records",
});
