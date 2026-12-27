import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
    Optional,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import { fromMinor } from "../../common/money";
import type { OrganizationContext } from "../../common/types/organization-context";
import { dayWords, moneyWords, timeWords } from "../../common/words-format";
import { businessTimezone, fallbackZone } from "../bookings/staff-availability";
import { ModuleAvailabilityService } from "../capabilities/module-availability.service";
import {
    leftToPayCents,
    LIVE_PAYMENT_WHERE,
    NOT_A_BOOKING_HOLD,
    OWED_WHERE,
} from "../invoices/invoice-state";
import { realOrderWhere } from "../orders/open-orders";
import { LINE_SERVICE_SELECT, lineName } from "../orders/order-line";
import { allows } from "../organizations/organization-policy";
import { paidUpTo } from "../subscriptions/paid-up-to";
import type {
    RowTone,
    TimelineKind,
    TimelineRow,
} from "./contact-timeline.rows";
import {
    amountWords,
    bookingEventRow,
    bookingRow,
    invoiceSentRow,
    joinHow,
    newestFirst,
    noteRow,
    orderRow,
    ordinal,
    packRow,
    paymentRow,
    SUB_EVENT_KINDS,
    subscriptionEventRow,
    TIMELINE_KINDS,
    visitRow,
    waitlistRow,
    windowOf,
} from "./contact-timeline.rows";
import { requireCustomerPower } from "./customer-access";

export interface ContactTimeline {
    /** The business's zone: the screen groups rows by its days. */
    timezone: string;
    /** The kinds this viewer may see, with how many each holds (first page). */
    kinds: { kind: TimelineKind; count: number }[] | null;
    /** What is next, soonest first; only on the first page. */
    comingUp: TimelineRow[] | null;
    /** The month asked for, newest first. */
    rows: TimelineRow[];
    /** Sources that couldn't be read: the page says one line for them. */
    failed: TimelineKind[];
    /** The `before` of the month earlier; null at the start of their history. */
    next: string | null;
}

/** The most of each kind Coming up shows. */
const COMING_UP = 10;

/** A booking to come, where it isn't simply booked. */
const NEXT_BOOKING: Partial<Record<string, [string, RowTone]>> = {
    REQUESTED: ["Waiting for your answer", "due"],
    PENDING: ["Waiting for payment", "due"],
};

/**
 * One customer page's timeline (DEC-316, VG9-Notes): what they did, a month
 * a page, newest first, and on the first page what is coming up. Each source
 * keeps its own permission and module check, as Customer Detail's blocks do
 * (`customer-detail.service.ts`): one the viewer can't read is left out, not
 * sent for the screen to hide. Amounts drop for a role without money access
 * ("amount hidden"). A source that fails is named in `failed`; the rest stand.
 */
@Injectable()
export class ContactTimelineService {
    private readonly logger = new Logger(ContactTimelineService.name);

    constructor(
        private readonly availability: ModuleAvailabilityService,
        @Optional() private readonly db: typeof prisma = prisma,
    ) {}

    async read(
        ctx: OrganizationContext,
        contactId: string,
        query: { before?: string; kinds?: TimelineKind[] } = {},
    ): Promise<ContactTimeline> {
        requireCustomerPower(ctx, "contact:read");
        const organizationId = ctx.organizationId;
        const now = new Date();
        const before = query.before ? new Date(query.before) : now;
        if (Number.isNaN(before.getTime())) {
            throw new BadRequestException("That isn't a date we can read.");
        }
        const first = !query.before;

        const contact = await this.db.contact.findFirst({
            where: { id: contactId, organizationId, removedAt: null },
            select: { firstName: true, lastName: true },
        });
        if (!contact) throw new NotFoundException("Contact not found");
        const firstName =
            [contact.firstName, contact.lastName]
                .map((n) => n?.trim())
                .find(Boolean) ?? "they";

        const [views, zone] = await Promise.all([
            this.availability.listViews({
                organizationId,
                organizationRole: ctx.role,
                organizationActions: ctx.actions,
            }),
            businessTimezone(this.db, organizationId).catch(() =>
                fallbackZone(ctx.edition),
            ),
        ]);
        const on = new Set(
            views.filter((v) => v.readiness !== "DISABLED").map((v) => v.key),
        );
        const commerce = on.has("COMMERCE");
        const orderAmounts = allows(ctx, "order:read");
        const seesMoney = allows(ctx, "invoice:read");
        // The same gates as Customer Detail's blocks.
        const may: Record<TimelineKind, boolean> = {
            visits: on.has("APPOINTMENTS") && allows(ctx, "booking:read"),
            bookings: on.has("APPOINTMENTS") && allows(ctx, "booking:read"),
            memberships:
                (on.has("PAYMENTS") && allows(ctx, "subscription:read")) ||
                (on.has("CLASS_PACKS") && allows(ctx, "pack:read")),
            orders: commerce && (orderAmounts || allows(ctx, "order:stage")),
            invoices: on.has("PAYMENTS") && seesMoney,
            notes: true,
        };
        const subsOn = on.has("PAYMENTS") && allows(ctx, "subscription:read");
        const packsOn =
            on.has("APPOINTMENTS") &&
            on.has("CLASS_PACKS") &&
            allows(ctx, "pack:read");
        const asked = new Set(query.kinds ?? TIMELINE_KINDS);
        const wanted = TIMELINE_KINDS.filter((k) => may[k] && asked.has(k));

        const links = may.orders
            ? await this.db.customerIdentityLink.findMany({
                  where: { organizationId, contactId },
                  select: { customerId: true, matchedOn: true },
              })
            : [];
        const customerIds = links.map((l) => l.customerId);
        const reasonOf = new Map(
            links.map((l) => [l.customerId, l.matchedOn as string | null]),
        );

        const latest = await this.latestBefore(ctx, contactId, before, wanted, {
            subsOn,
            packsOn,
            customerIds,
        });
        const { from, to } = windowOf(before, latest);
        const window = { gte: from, lt: to };
        const failed: TimelineKind[] = [];
        const rows: TimelineRow[] = [];
        const names = new NameCache(this.db);

        const sources: Record<TimelineKind, () => Promise<TimelineRow[]>> = {
            visits: async () => {
                const visits = await this.db.visit.findMany({
                    where: { organizationId, contactId, at: window },
                    select: {
                        id: true,
                        at: true,
                        how: true,
                        markedBy: { select: { name: true } },
                        booking: {
                            select: {
                                startAt: true,
                                service: { select: { name: true } },
                            },
                        },
                    },
                });
                return visits.map((v) =>
                    visitRow(
                        {
                            id: v.id,
                            at: v.at,
                            how: v.how,
                            markedBy: blankToNull(v.markedBy?.name),
                            booking: v.booking
                                ? {
                                      service: v.booking.service.name,
                                      startAt: v.booking.startAt,
                                  }
                                : null,
                        },
                        zone,
                    ),
                );
            },
            bookings: async () => {
                const [bookings, events, waitlist] = await Promise.all([
                    this.db.booking.findMany({
                        where: {
                            organizationId,
                            contactId,
                            startAt: { gte: from, lt: to < now ? to : now },
                            status: { not: "CANCELLED" },
                            // A check-in's own row says it (visits).
                            visit: null,
                        },
                        select: {
                            id: true,
                            startAt: true,
                            outcome: true,
                            service: { select: { name: true } },
                            staff: { select: { name: true } },
                            events: {
                                where: {
                                    type: { in: ["ATTENDED", "NO_SHOW"] },
                                },
                                orderBy: { createdAt: "desc" },
                                take: 1,
                                select: { actorUserId: true },
                            },
                        },
                    }),
                    this.db.bookingEvent.findMany({
                        where: {
                            organizationId,
                            type: { in: ["RESCHEDULED", "CANCELLED"] },
                            createdAt: window,
                            booking: { contactId },
                        },
                        select: {
                            id: true,
                            bookingId: true,
                            type: true,
                            createdAt: true,
                            actorUserId: true,
                            fromStartAt: true,
                            toStartAt: true,
                            booking: {
                                select: {
                                    cancelledLate: true,
                                    service: { select: { name: true } },
                                },
                            },
                        },
                    }),
                    this.db.classWaitlistEntry.findMany({
                        where: { organizationId, contactId, createdAt: window },
                        select: {
                            id: true,
                            createdAt: true,
                            startAt: true,
                            status: true,
                            service: { select: { name: true } },
                        },
                    }),
                ]);
                await names.load([
                    ...bookings.map((b) => b.events[0]?.actorUserId),
                    ...events.map((e) => e.actorUserId),
                ]);
                return [
                    ...bookings.map((b) =>
                        bookingRow(
                            {
                                id: b.id,
                                startAt: b.startAt,
                                service: b.service.name,
                                staff: b.staff?.name ?? null,
                                outcome: b.outcome,
                                markedBy: names.get(b.events[0]?.actorUserId),
                            },
                            zone,
                        ),
                    ),
                    ...events.flatMap((e) => {
                        const row = bookingEventRow(
                            {
                                id: e.id,
                                bookingId: e.bookingId,
                                type: e.type,
                                at: e.createdAt,
                                service: e.booking.service.name,
                                actor: names.get(e.actorUserId),
                                fromStartAt: e.fromStartAt,
                                toStartAt: e.toStartAt,
                                cancelledLate: e.booking.cancelledLate,
                            },
                            zone,
                            firstName,
                        );
                        return row ? [row] : [];
                    }),
                    ...waitlist.map((w) =>
                        waitlistRow(
                            {
                                id: w.id,
                                createdAt: w.createdAt,
                                startAt: w.startAt,
                                service: w.service.name,
                                status: w.status,
                            },
                            zone,
                        ),
                    ),
                ];
            },
            memberships: async () => {
                const [events, packs] = await Promise.all([
                    subsOn
                        ? this.db.subscriptionEvent.findMany({
                              where: {
                                  organizationId,
                                  createdAt: window,
                                  subscription: { contactId },
                              },
                              select: {
                                  id: true,
                                  subscriptionId: true,
                                  kind: true,
                                  createdAt: true,
                                  actorKind: true,
                                  actorUserId: true,
                                  data: true,
                                  subscription: {
                                      select: {
                                          plan: { select: { name: true } },
                                      },
                                  },
                              },
                          })
                        : [],
                    packsOn
                        ? this.db.packPurchase.findMany({
                              where: {
                                  organizationId,
                                  contactId,
                                  createdAt: window,
                              },
                              select: {
                                  id: true,
                                  createdAt: true,
                                  credits: true,
                                  expiresAt: true,
                                  price: true,
                                  currency: true,
                                  createdByUserId: true,
                                  paidBy: true,
                                  pack: { select: { name: true } },
                                  invoices: {
                                      where: { kind: "INVOICE" },
                                      orderBy: { createdAt: "desc" },
                                      take: 1,
                                      select: { status: true },
                                  },
                              },
                          })
                        : [],
                ]);
                await names.load([
                    ...events.map((e) => e.actorUserId),
                    ...packs.map((p) => p.createdByUserId),
                ]);
                return [
                    ...events.flatMap((e) => {
                        const to = (
                            e.data as { to?: { name?: unknown } } | null
                        )?.to;
                        const row = subscriptionEventRow(
                            {
                                id: e.id,
                                subscriptionId: e.subscriptionId,
                                kind: e.kind,
                                at: e.createdAt,
                                plan: e.subscription.plan.name,
                                actorKind: e.actorKind,
                                actor: names.get(e.actorUserId),
                                toPlan:
                                    typeof to?.name === "string"
                                        ? to.name
                                        : null,
                            },
                            zone,
                            firstName,
                        );
                        return row ? [row] : [];
                    }),
                    ...packs.map((p) =>
                        packRow(
                            {
                                id: p.id,
                                createdAt: p.createdAt,
                                pack: p.pack.name,
                                credits: p.credits,
                                expiresAt: p.expiresAt,
                                price: p.price,
                                currency: p.currency,
                                by: names.get(p.createdByUserId),
                                paidBy: p.paidBy,
                                invoice: p.invoices[0]?.status ?? null,
                            },
                            zone,
                            seesMoney,
                        ),
                    ),
                ];
            },
            orders: async () => {
                if (customerIds.length === 0) return [];
                const orders = await this.db.order.findMany({
                    where: {
                        organizationId,
                        customerId: { in: customerIds },
                        createdAt: window,
                        ...realOrderWhere(),
                    },
                    select: {
                        id: true,
                        orderId: true,
                        customerId: true,
                        createdAt: true,
                        placedOnline: true,
                        status: true,
                        stage: true,
                        paymentStatus: true,
                        total: true,
                        currency: true,
                        items: {
                            take: 12,
                            select: {
                                quantity: true,
                                product: { select: { name: true } },
                                ...LINE_SERVICE_SELECT,
                            },
                        },
                    },
                });
                return orders.map((o) =>
                    orderRow(
                        {
                            id: o.id,
                            number: o.orderId,
                            createdAt: o.createdAt,
                            placedOnline: o.placedOnline,
                            status: o.status,
                            stage: o.stage,
                            paymentStatus: o.paymentStatus,
                            total: o.total,
                            currency: o.currency,
                            items: o.items.map((i) => ({
                                name: lineName(i),
                                quantity: i.quantity,
                            })),
                            linkReason: o.customerId
                                ? (reasonOf.get(o.customerId) ?? null)
                                : null,
                        },
                        zone,
                        orderAmounts,
                    ),
                );
            },
            invoices: async () => {
                // An order's own paper is said on the order (ADR-008).
                const mine = { organizationId, contactId, ...OWED_WHERE };
                const [sent, paid] = await Promise.all([
                    this.db.invoice.findMany({
                        where: {
                            ...mine,
                            issuedAt: window,
                            status: { not: "DRAFT" },
                        },
                        select: {
                            id: true,
                            number: true,
                            status: true,
                            issuedAt: true,
                            createdAt: true,
                            dueAt: true,
                            total: true,
                            currency: true,
                            subscription: {
                                select: { plan: { select: { name: true } } },
                            },
                            packPurchase: {
                                select: { pack: { select: { name: true } } },
                            },
                        },
                    }),
                    this.db.invoicePayment.findMany({
                        where: {
                            organizationId,
                            receivedAt: window,
                            ...LIVE_PAYMENT_WHERE,
                            invoice: mine,
                        },
                        select: {
                            id: true,
                            invoiceId: true,
                            receivedAt: true,
                            method: true,
                            amountCents: true,
                            currency: true,
                            invoice: { select: { number: true } },
                        },
                    }),
                ]);
                return [
                    ...sent.map((i) =>
                        invoiceSentRow(
                            {
                                id: i.id,
                                number: i.number,
                                issuedAt: i.issuedAt ?? i.createdAt,
                                dueAt: i.dueAt,
                                what:
                                    i.subscription?.plan.name ??
                                    i.packPurchase?.pack.name ??
                                    null,
                                total: i.total,
                                currency: i.currency,
                                status: i.status,
                            },
                            zone,
                        ),
                    ),
                    ...paid.map((p) =>
                        paymentRow(
                            {
                                id: p.id,
                                invoiceId: p.invoiceId,
                                number: p.invoice.number,
                                receivedAt: p.receivedAt,
                                method: p.method,
                                amountMinor: p.amountCents,
                                currency: p.currency,
                            },
                            zone,
                        ),
                    ),
                ];
            },
            notes: async () => {
                const notes = await this.db.contactNote.findMany({
                    where: {
                        organizationId,
                        contactId,
                        body: { not: "" },
                        createdAt: window,
                    },
                    select: {
                        id: true,
                        body: true,
                        createdAt: true,
                        createdByUserId: true,
                    },
                });
                await names.load(notes.map((n) => n.createdByUserId));
                return notes.map((n) =>
                    noteRow(
                        {
                            id: n.id,
                            createdAt: n.createdAt,
                            body: n.body,
                            author: names.get(n.createdByUserId),
                            mine: n.createdByUserId === ctx.userId,
                        },
                        zone,
                    ),
                );
            },
        };

        await Promise.all(
            wanted.map(async (kind) => {
                try {
                    rows.push(...(await sources[kind]()));
                } catch (error) {
                    this.logger.error(
                        `Timeline source "${kind}" failed: ${
                            error instanceof Error ? error.name : "unknown"
                        }`,
                    );
                    failed.push(kind);
                }
            }),
        );
        rows.sort(newestFirst);

        // Asked of the rows themselves, not when the record was made: one
        // merged in, or linked later, brings history from before it.
        const older = await this.latestBefore(ctx, contactId, from, wanted, {
            subsOn,
            packsOn,
            customerIds,
        });
        const next = older ? from.toISOString() : null;

        if (!first) {
            return {
                timezone: zone,
                kinds: null,
                comingUp: null,
                rows,
                failed,
                next,
            };
        }
        const [kinds, comingUp] = await Promise.all([
            this.counts(ctx, contactId, wanted, {
                subsOn,
                packsOn,
                customerIds,
            }).catch(() => null),
            this.comingUp(ctx, contactId, zone, now, {
                bookings: may.bookings,
                invoices: may.invoices,
                subs: subsOn,
                seesMoney,
            }).catch((): TimelineRow[] | null => null),
        ]);
        return { timezone: zone, kinds, comingUp, rows, failed, next };
    }

    /**
     * When their newest row before `before` was, over the kinds asked for;
     * null with none. A source that can't be read is left out here: its own
     * read names it in `failed`.
     */
    private async latestBefore(
        ctx: OrganizationContext,
        contactId: string,
        before: Date,
        kinds: TimelineKind[],
        on: { subsOn: boolean; packsOn: boolean; customerIds: string[] },
    ): Promise<Date | null> {
        const organizationId = ctx.organizationId;
        const mine = { organizationId, contactId };
        const lt = { lt: before };
        const createdAt = {
            orderBy: { createdAt: "desc" },
            select: { createdAt: true },
        } as const;
        const invoice = { ...mine, ...OWED_WHERE };
        const reads: Record<TimelineKind, () => Promise<unknown>[]> = {
            visits: () => [
                this.db.visit.findFirst({
                    where: { ...mine, at: lt },
                    orderBy: { at: "desc" },
                    select: { at: true },
                }),
            ],
            bookings: () => [
                this.db.booking.findFirst({
                    where: {
                        ...mine,
                        startAt: lt,
                        status: { not: "CANCELLED" },
                        visit: null,
                    },
                    orderBy: { startAt: "desc" },
                    select: { startAt: true },
                }),
                this.db.bookingEvent.findFirst({
                    where: {
                        organizationId,
                        type: { in: ["RESCHEDULED", "CANCELLED"] },
                        createdAt: lt,
                        booking: { contactId },
                    },
                    ...createdAt,
                }),
                this.db.classWaitlistEntry.findFirst({
                    where: { ...mine, createdAt: lt },
                    ...createdAt,
                }),
            ],
            memberships: () => [
                ...(on.subsOn
                    ? [
                          this.db.subscriptionEvent.findFirst({
                              where: {
                                  organizationId,
                                  createdAt: lt,
                                  kind: { in: SUB_EVENT_KINDS },
                                  subscription: { contactId },
                              },
                              ...createdAt,
                          }),
                      ]
                    : []),
                ...(on.packsOn
                    ? [
                          this.db.packPurchase.findFirst({
                              where: { ...mine, createdAt: lt },
                              ...createdAt,
                          }),
                      ]
                    : []),
            ],
            orders: () =>
                on.customerIds.length === 0
                    ? []
                    : [
                          this.db.order.findFirst({
                              where: {
                                  organizationId,
                                  customerId: { in: on.customerIds },
                                  createdAt: lt,
                                  ...realOrderWhere(),
                              },
                              ...createdAt,
                          }),
                      ],
            invoices: () => [
                this.db.invoice.findFirst({
                    where: {
                        ...invoice,
                        issuedAt: lt,
                        status: { not: "DRAFT" },
                    },
                    orderBy: { issuedAt: "desc" },
                    select: { issuedAt: true },
                }),
                this.db.invoicePayment.findFirst({
                    where: {
                        organizationId,
                        receivedAt: lt,
                        ...LIVE_PAYMENT_WHERE,
                        invoice,
                    },
                    orderBy: { receivedAt: "desc" },
                    select: { receivedAt: true },
                }),
            ],
            notes: () => [
                this.db.contactNote.findFirst({
                    where: { ...mine, body: { not: "" }, createdAt: lt },
                    ...createdAt,
                }),
            ],
        };
        const found = await Promise.all(
            kinds.map(async (kind) => {
                try {
                    return await Promise.all(reads[kind]());
                } catch {
                    return [];
                }
            }),
        );
        // Each row holds only its own date.
        const dates = found
            .flat()
            .flatMap((row) =>
                row ? Object.values(row as Record<string, unknown>) : [],
            )
            .filter((d): d is Date => d instanceof Date);
        return dates.length > 0
            ? new Date(Math.max(...dates.map((d) => d.getTime())))
            : null;
    }

    /** How many rows each kind holds over all time: the chips (Visits 64). */
    private async counts(
        ctx: OrganizationContext,
        contactId: string,
        kinds: TimelineKind[],
        on: { subsOn: boolean; packsOn: boolean; customerIds: string[] },
    ): Promise<{ kind: TimelineKind; count: number }[]> {
        const organizationId = ctx.organizationId;
        const where = { organizationId, contactId };
        const count: Record<TimelineKind, () => Promise<number>> = {
            visits: () => this.db.visit.count({ where }),
            bookings: () => this.db.booking.count({ where }),
            memberships: async () =>
                (on.subsOn
                    ? await this.db.customerSubscription.count({ where })
                    : 0) +
                (on.packsOn ? await this.db.packPurchase.count({ where }) : 0),
            orders: () =>
                on.customerIds.length === 0
                    ? Promise.resolve(0)
                    : this.db.order.count({
                          where: {
                              organizationId,
                              customerId: { in: on.customerIds },
                              ...realOrderWhere(),
                          },
                      }),
            invoices: () =>
                this.db.invoice.count({
                    where: {
                        ...where,
                        ...OWED_WHERE,
                        ...NOT_A_BOOKING_HOLD,
                        status: { not: "DRAFT" },
                    },
                }),
            notes: () =>
                this.db.contactNote.count({
                    where: { ...where, body: { not: "" } },
                }),
        };
        return Promise.all(
            kinds.map(async (kind) => ({ kind, count: await count[kind]() })),
        );
    }

    /** What is next: bookings, waitlist places, an invoice due, a renewal. */
    private async comingUp(
        ctx: OrganizationContext,
        contactId: string,
        zone: string,
        now: Date,
        may: {
            bookings: boolean;
            invoices: boolean;
            subs: boolean;
            seesMoney: boolean;
        },
    ): Promise<TimelineRow[]> {
        const organizationId = ctx.organizationId;
        const rows: TimelineRow[] = [];
        const at = (d: Date) => `${timeWords(d, zone)}`;
        const [bookings, waitlist, invoices, subs] = await Promise.all([
            may.bookings
                ? this.db.booking.findMany({
                      where: {
                          organizationId,
                          contactId,
                          startAt: { gte: now },
                          status: { in: ["CONFIRMED", "PENDING", "REQUESTED"] },
                          OR: [
                              { holdExpiresAt: null },
                              { holdExpiresAt: { gt: now } },
                          ],
                      },
                      orderBy: { startAt: "asc" },
                      take: COMING_UP,
                      select: {
                          id: true,
                          startAt: true,
                          status: true,
                          paidWith: true,
                          bookedOnline: true,
                          service: { select: { name: true } },
                          staff: { select: { name: true } },
                      },
                  })
                : [],
            may.bookings
                ? this.db.classWaitlistEntry.findMany({
                      where: {
                          organizationId,
                          contactId,
                          startAt: { gte: now },
                          status: { in: ["WAITING", "OFFERED"] },
                      },
                      orderBy: { startAt: "asc" },
                      take: COMING_UP,
                      select: {
                          id: true,
                          startAt: true,
                          position: true,
                          status: true,
                          service: { select: { name: true } },
                      },
                  })
                : [],
            may.invoices
                ? this.db.invoice.findMany({
                      where: {
                          organizationId,
                          contactId,
                          status: "ISSUED",
                          ...OWED_WHERE,
                      },
                      orderBy: { dueAt: "asc" },
                      take: COMING_UP,
                      select: {
                          id: true,
                          number: true,
                          issuedAt: true,
                          dueAt: true,
                          total: true,
                          paidCents: true,
                          currency: true,
                          subscription: {
                              select: { plan: { select: { name: true } } },
                          },
                          packPurchase: {
                              select: { pack: { select: { name: true } } },
                          },
                      },
                  })
                : [],
            may.subs
                ? this.db.customerSubscription.findMany({
                      where: {
                          organizationId,
                          contactId,
                          status: "ACTIVE",
                          pausedAt: null,
                      },
                      orderBy: { currentPeriodEnd: "asc" },
                      take: COMING_UP,
                      select: {
                          id: true,
                          status: true,
                          currentPeriodEnd: true,
                          pausedAt: true,
                          pausedUntil: true,
                          timezone: true,
                          cancelAtPeriodEnd: true,
                          price: true,
                          currency: true,
                          plan: { select: { name: true } },
                      },
                  })
                : [],
        ]);
        const uses: Record<string, string> = {
            MEMBERSHIP: "uses their membership",
            PACK: "uses a pack class",
        };
        for (const b of bookings) {
            const [result, tone] = NEXT_BOOKING[b.status] ?? [
                "Booked",
                "plain",
            ];
            rows.push({
                id: `booking:${b.id}`,
                at: b.startAt.toISOString(),
                kind: "bookings",
                title: b.staff
                    ? `${b.service.name} with ${b.staff.name}`
                    : b.service.name,
                how: joinHow(
                    at(b.startAt),
                    b.status === "REQUESTED"
                        ? "Asked for on the site"
                        : b.bookedOnline
                          ? "Booked on the site"
                          : "Booked by your team",
                    b.paidWith ? uses[b.paidWith] : null,
                ),
                result,
                tone,
                ref: { type: "booking", id: b.id },
            });
        }
        for (const w of waitlist) {
            rows.push({
                id: `waitlist:${w.id}`,
                at: w.startAt.toISOString(),
                kind: "bookings",
                title: `Waitlist: ${w.service.name}`,
                how:
                    w.status === "OFFERED"
                        ? joinHow(at(w.startAt), "A place is held for them")
                        : joinHow(
                              at(w.startAt),
                              `${ordinal(w.position)} in line`,
                              "they get an email if a place frees",
                          ),
                result: w.status === "OFFERED" ? "Place offered" : "Waitlist",
                tone: w.status === "OFFERED" ? "due" : "plain",
                ref: { type: "waitlist", id: w.id },
            });
        }
        for (const i of invoices) {
            const due = i.dueAt ?? i.issuedAt ?? now;
            rows.push({
                id: `invoice:${i.id}`,
                at: due.toISOString(),
                kind: "invoices",
                title: joinHow(
                    i.number ? `Invoice ${i.number}` : "Invoice",
                    i.subscription?.plan.name ??
                        i.packPurchase?.pack.name ??
                        null,
                ),
                how: joinHow(
                    due < now ? "Overdue" : "Due",
                    moneyWords(fromMinor(leftToPayCents(i)), i.currency),
                    i.issuedAt ? `sent ${dayWords(i.issuedAt, zone)}` : null,
                ),
                result: "Unpaid",
                tone: "due",
                ref: { type: "invoice", id: i.id },
            });
        }
        const ends = await paidUpTo(
            this.db,
            organizationId,
            subs.filter((s) => s.cancelAtPeriodEnd),
        );
        for (const s of subs) {
            rows.push({
                id: `sub:${s.id}`,
                at: (ends.get(s.id) ?? s.currentPeriodEnd).toISOString(),
                kind: "memberships",
                title: s.cancelAtPeriodEnd
                    ? `${s.plan.name} ends`
                    : `${s.plan.name} renews`,
                how: amountWords(s.price, s.currency, may.seesMoney) ?? "",
                result: s.cancelAtPeriodEnd ? "Ending" : "Renews",
                tone: "plain",
                ref: { type: "subscription", id: s.id },
            });
        }
        rows.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
        // Each source is held to its own count above: a pile of overdue
        // invoices never pushes a booking out.
        return rows;
    }
}

/** Team members' names, read once per page. A blank name is no name. */
class NameCache {
    private readonly names = new Map<string, string | null>();
    constructor(private readonly db: typeof prisma) {}

    async load(ids: (string | null | undefined)[]): Promise<void> {
        const missing = [
            ...new Set(
                ids.filter((id): id is string => !!id && !this.names.has(id)),
            ),
        ];
        if (missing.length === 0) return;
        const users = await this.db.user.findMany({
            where: { id: { in: missing } },
            select: { id: true, name: true },
        });
        for (const id of missing) this.names.set(id, null);
        for (const u of users) this.names.set(u.id, blankToNull(u.name));
    }

    get(id: string | null | undefined): string | null {
        return id ? (this.names.get(id) ?? null) : null;
    }
}

/** A name with only spaces is no name. */
function blankToNull(name: string | null | undefined): string | null {
    const trimmed = name?.trim() ?? "";
    return trimmed.length > 0 ? trimmed : null;
}
