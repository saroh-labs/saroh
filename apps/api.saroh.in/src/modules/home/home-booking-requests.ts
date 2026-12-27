import type { Prisma, prisma } from "@saroh/database";
import { DateTime } from "luxon";

import { whenWords } from "../../common/words-format";
import { firstNameOf } from "./home-inline-words";
import type { HomeAction, HomeEvidence, HomeInput } from "./home-model";
import { EVIDENCE_LIMIT, holds, personName } from "./home-model";
import type { HomeNarrow } from "./home-staff";
import { diaryWhere, WHOLE_BUSINESS } from "./home-staff";

/**
 * Booking requests (DEC-307): customers' bookings of a service set to
 * "I approve each booking", waiting for the team. People waiting, so they
 * rank with orders and enquiries. Each row offers **Confirm**
 * (`POST …/bookings/:id/confirm`) and **Turn down** (the booking's own
 * cancel), both `booking:write`, and the customer is told either way.
 *
 * From the start of today in the business's zone, soonest first; a staff
 * member sees only their own diary's (F11). Rides `needGroups` and
 * `needsRanked`, never the flat `needs`.
 */

type Db = typeof prisma;

export const BOOKING_REQUESTS_CODE = "APPOINTMENTS_BOOKING_REQUESTS";

/** How many it reads at most for the group's count. */
export const REQUESTS_READ_LIMIT = 200;

interface RequestRow {
    id: string;
    startAt: Date;
    bookerName: string | null;
    bookerEmail: string | null;
    service: { name: string };
    contact: {
        firstName: string | null;
        lastName: string | null;
        email: string | null;
    } | null;
}

function filled(text: string | null | undefined): string | null {
    const out = text?.trim() ?? "";
    return out.length > 0 ? out : null;
}

/** The row's evidence, with Confirm and Turn down for whoever may. */
export function requestEvidence(
    row: RequestRow,
    zone: string,
    mayDecide: boolean,
): HomeEvidence {
    const who =
        (row.contact ? personName(row.contact) : null) ??
        filled(row.bookerName) ??
        filled(row.bookerEmail);
    const person = firstNameOf(who);
    const service = row.service.name;
    const when = whenWords(row.startAt, zone, { weekday: true });
    const ev: HomeEvidence = {
        id: row.id,
        title: service,
        subtitle: who,
        at: row.startAt.toISOString(),
        amountMinor: null,
        currency: null,
        href: `/bookings/${row.id}`,
        tag: "Wants to book",
        tone: "due",
        detail: when,
    };
    if (!mayDecide) return ev;
    const them = person ?? "They";
    ev.inline = {
        kind: "CONFIRM",
        label: "Confirm",
        confirm: `This confirms ${person ? `${person}'s` : "the"} ${service} on ${when}. ${them} ${person ? "is" : "are"} told it's booked.`,
        yes: "Confirm",
        done: "Confirmed",
        sends: true,
        undoable: true,
        target: row.id,
        person,
    };
    ev.second = {
        kind: "TURN_DOWN",
        label: "Turn down",
        confirm: `This turns down ${person ? `${person}'s` : "the"} request for ${service} on ${when}. ${them} ${person ? "is" : "are"} told, and the time opens up for someone else.`,
        yes: "Turn down",
        done: "Turned down",
        sends: true,
        undoable: false,
        target: row.id,
        person,
    };
    return ev;
}

/** The source: one action, or null when nobody is waiting. */
export async function readBookingRequests(
    db: Db,
    input: HomeInput,
    clock: { now: Date; zone: string },
    narrow: HomeNarrow = WHOLE_BUSINESS,
): Promise<HomeAction | null> {
    const from = DateTime.fromJSDate(clock.now, { zone: clock.zone })
        .startOf("day")
        .toJSDate();
    const where: Prisma.BookingWhereInput = {
        ...diaryWhere(narrow.staff),
        organizationId: input.organizationId,
        status: "REQUESTED",
        startAt: { gte: from },
    };
    const rows = (await db.booking.findMany({
        where,
        orderBy: [{ startAt: "asc" }, { id: "asc" }],
        take: REQUESTS_READ_LIMIT,
        select: {
            id: true,
            startAt: true,
            bookerName: true,
            bookerEmail: true,
            service: { select: { name: true } },
            contact: {
                select: { firstName: true, lastName: true, email: true },
            },
        },
    })) as RequestRow[];
    if (rows.length === 0) return null;
    const count =
        rows.length < REQUESTS_READ_LIMIT
            ? rows.length
            : await db.booking.count({ where });
    const mayDecide = holds(input, "booking:write");
    return {
        code: BOOKING_REQUESTS_CODE,
        title:
            count === 1
                ? "1 booking request to confirm"
                : `${count} booking requests to confirm`,
        href: "/bookings",
        severity: "OVERDUE",
        moduleKey: "APPOINTMENTS",
        count,
        late: 0,
        evidence: rows
            .slice(0, EVIDENCE_LIMIT)
            .map((r) => requestEvidence(r, clock.zone, mayDecide)),
    };
}
