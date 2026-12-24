import "server-only";

import { mayReadBookingsList } from "@/lib/bookings/access";
import { readPosterBrand } from "@/lib/check-in/brand";
import { organizationName } from "@/lib/check-in/org-name";
import type { ServerRead } from "@/lib/query/route";
import { readWebAddressLinks } from "@/lib/sites/share-links-read";

import {
    checkInSettingsRead,
    checkInTodayRead,
    contactVisitsRead,
    personOptionsRead,
} from "./queries";
import {
    readCheckInSettings,
    readCheckInToday,
    readContactVisits,
    readPersonOptions,
} from "./service";
import type { CheckInSettingsRead } from "./types";

/** Check-in is part of Bookings: the same gate. */
export const mayReadCheckIn = mayReadBookingsList;

type NoAsk = Parameters<typeof checkInSettingsRead.options>[1];

async function readSettings(): Promise<CheckInSettingsRead | null> {
    const [settings, links, business, brand] = await Promise.all([
        readCheckInSettings(),
        readWebAddressLinks(),
        organizationName(),
        readPosterBrand(),
    ]);
    if (!settings) return null;
    return {
        settings,
        origin: links?.origin ?? null,
        business,
        brand,
        siteLive: links ? links.links.site !== null : null,
    };
}

export const checkInSettingsServer: ServerRead<NoAsk, CheckInSettingsRead> = {
    read: checkInSettingsRead,
    service: readSettings,
};

export const checkInTodayServer: ServerRead<
    Parameters<typeof checkInTodayRead.options>[1],
    Awaited<ReturnType<typeof readCheckInToday>> & object
> = {
    read: checkInTodayRead,
    service: readCheckInToday,
};

export const personOptionsServer: ServerRead<
    Parameters<typeof personOptionsRead.options>[1],
    Awaited<ReturnType<typeof readPersonOptions>> & object
> = {
    read: personOptionsRead,
    service: ({ contactId }) => readPersonOptions(contactId),
};

export const contactVisitsServer: ServerRead<
    Parameters<typeof contactVisitsRead.options>[1],
    Awaited<ReturnType<typeof readContactVisits>> & object
> = {
    read: contactVisitsRead,
    service: ({ contactId, all }) => readContactVisits(contactId, all === "1"),
};
