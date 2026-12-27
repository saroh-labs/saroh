import { DateTime } from "luxon";

import { toMoneyString } from "../../common/money";
import type { GstOnPrice } from "../invoices/gst-price";
import { isBillOfSupply } from "../invoices/invoice-title";
import type { OrderStage } from "../orders/dto";
import { goesByCourier, typeOf } from "../orders/fulfilment";
import { isServiceLine, lineName } from "../orders/order-line";
import type { PickupPlace } from "../stores/pickup-place";
import { pickupPlaceOf } from "../stores/pickup-place";
import type { PublicPlan } from "../subscriptions/public-plans.service";
import type {
    AccountChange,
    AccountCourse,
    AccountInvoiceDue,
    AccountWaitlistPlace,
} from "./account-details-view";
import type { AccountTab } from "./account-tabs";
import type { TrackState, TrackStep } from "./account-track";
import { orderTrack, REFUND_LINE } from "./account-track";
import type { AccountVisits } from "./member-visits";

/**
 * What a signed-in customer may see of their own record (ADR-011 "What the
 * customer sees is an allow-list"; round-2 plan A, A5). The only way
 * customer data leaves the account routes: every answer is built here from
 * named fields, never by spreading a row.
 *
 * Never in any of these: staff notes, a Needs attention entry the team
 * wrote (or its wording), another person on the same booking, the booker
 * fields a staff member typed, payment references, and internal ids beyond
 * a row's own opaque `ref`. `customer-view.spec.ts` feeds every serializer a
 * row carrying those and checks none comes out.
 */

// A6's bookings: their own allow-list file, part of this one.
export * from "./account-bookings-view";
// A11's packs on sale and pack purchases: the same.
export * from "./account-packs-view";
// Invoices to pay, a class's line, courses, email choices and what changed
// since the last visit (DEC-142): the same.
export * from "./account-details-view";

/** A read that failed says so; it never reads as "none" (A5). */
export type Block<T> = { ok: true; value: T } | { ok: false };

export interface AccountView {
    /** The contact's name, or null until the customer gives one. */
    name: string | null;
    /**
     * The verified sign-in email: the account's, never a placeholder. Null
     * for an account made by phone alone (DEC-196).
     */
    email: string | null;
    /** A contact detail, not a way to sign in (default 75). */
    phone: string | null;
    /** The verified phone they sign in with by WhatsApp (DEC-196), or null. */
    signInPhone: string | null;
    /** Their GSTIN for their invoices (R16), or null. Absent on a business without GST (E3). */
    gstin?: string | null;
    businessName: string;
    tabs: AccountTab[];
    /** What the business offers, for which Home cards to draw. */
    offers: { appointments: boolean; orders: boolean; plans: boolean };
    bookingsLabel: "Bookings" | "Appointments";
    /** Whether "Add a health note" shows (once staff can act on it, C12). */
    healthNotes: boolean;
    /**
     * What the notes card asks for, by what the business is (UX-040):
     * `health` for a practice, `food` for a kitchen, else `general`.
     */
    notesKind: NotesKind;
    /** Messages from the business they haven't opened yet (A13): the tab's dot. */
    unreadMessages: number;
}

/** What the customer's notes for the team are about (UX-040). */
export type NotesKind = "health" | "food" | "general";

/**
 * The industry templates (`@saroh/templates`) whose businesses ask about
 * health or about food. A site made from any other, or before the template
 * was recorded, asks in general words: never health on a bakery or a
 * boutique (UX-040).
 */
const NOTES_BY_TEMPLATE: ReadonlyMap<string, NotesKind> = new Map<
    string,
    NotesKind
>([
    ["clinic", "health"],
    ["dietician", "health"],
    ["gym", "health"],
    ["bakery", "food"],
]);

/** The notes' kind for a business whose website was made from `templateId`. */
export function notesKindOf(templateId: string | null | undefined): NotesKind {
    return (templateId ? NOTES_BY_TEMPLATE.get(templateId) : null) ?? "general";
}

export interface AccountBooking {
    ref: string;
    service: string;
    startAt: string;
    endAt: string;
    timezone: string;
    /** Who it is with, by the name the business shows. */
    staff: string | null;
    /** Video call rather than in person; null when the service says neither. */
    online: boolean | null;
    /** Still to pay, as its Bookings row says it (`dueView`); Home only. */
    due?: { amount: string; currency: string } | null;
    /** The video link to join, as its Bookings row has it (`meetingView`). */
    meetingUrl?: string | null;
    /** Its due can be paid online now, as its Bookings row says; Home only. */
    payOnline?: boolean;
}

export interface AccountOrder {
    ref: string;
    number: string;
    placedAt: string;
    total: string;
    currency: string;
    /** Still on its way, rather than done, refunded or cancelled. */
    open: boolean;
    /** What the customer reads for where it is: its step, or how it ended. */
    status: string;
    /** How it leaves: "Pick-up", "Shipping"… (A7). */
    fulfilment: string;
    items: { name: string; quantity: number; photo: AccountLinePhoto | null }[];
    /** Lines beyond the ones listed. */
    moreItems: number;
}

/** One visit of a treatment bought as an order (E9; A7). */
export interface AccountOrderVisit {
    number: number;
    /** Null for a visit not booked yet. */
    startAt: string | null;
    timezone: string | null;
    state: "done" | "booked" | "missed" | "to-book";
}

/** A line's product photo: its first, never a video (U2). */
export interface AccountLinePhoto {
    url: string;
    alt: string | null;
}

export interface AccountOrderLine {
    /** The product's name, or the service's for a treatment (E9). */
    name: string;
    quantity: number;
    kind: "product" | "service";
    /** A treatment's visits, in order; null on a product's line. */
    visits: AccountOrderVisit[] | null;
    /** The product's first photo; null without one, or on a service. */
    photo: AccountLinePhoto | null;
    /** The catalogue's product and option ids, as the public shop shows them. */
    productId: string | null;
    variantId: string | null;
    /**
     * Order again (U2): the listing to put back in the bag on this site, when
     * it is still offered at the order's own storefront; else null. Never a
     * price: the bag re-quotes.
     */
    listingId: string | null;
    /** Still offered here, so Order again re-adds it. */
    offered: boolean;
}

/** One order with its Track (A7). */
export interface AccountOrderDetail {
    ref: string;
    number: string;
    placedAt: string;
    total: string;
    currency: string;
    fulfilment: string;
    state: TrackState;
    status: string;
    lines: AccountOrderLine[];
    /** Its type's steps, each done, now or next, with its line. */
    steps: TrackStep[];
    /** Who took it and its number, once staff record them (DEC-045). */
    courier: {
        name: string | null;
        trackingNumber: string | null;
        /** Only an http(s) link staff typed; anything else is dropped. */
        trackingUrl: string | null;
    } | null;
    /** "Money back in 5–7 days" on a refunded order. */
    refund: string | null;
    /** The paid invoice's ref, for its receipt; null until there is one. */
    receipt: string | null;
    /**
     * A pick-up's place (UX-025): the storefront's public address and
     * hours, when it is a place customers visit with an address; else null.
     */
    collectFrom: PickupPlace | null;
}

export interface AccountPlan {
    ref: string;
    name: string;
    price: string;
    currency: string;
    /**
     * The GST on the price as the next renewal will charge it (12 Oct
     * 2026): the price they are on, the GST in or on it, and the amount to
     * pay. Null when nothing is said about GST: the price is what is paid.
     */
    gst: GstOnPrice | null;
    interval: string;
    status: "ACTIVE" | "PAUSED";
    /** The next renewal; null while paused or ending. */
    renewsAt: string | null;
    pausedUntil: string | null;
    /** Set to end: the day it does. */
    endsAt: string | null;
    /** The day it is paid up to. Absent from an older API. */
    paidUpTo?: string;
    /** The zone its dates are days in (a pause ends at the start of a day there). */
    timezone: string;
}

/**
 * A plan on the account's Plan tab (A8): the plan as Home shows it, its
 * classes this month, a "Pay now" when an invoice is overdue, and what the
 * member may do to it from here.
 */
export interface AccountSubscription extends AccountPlan {
    /** This month's classes (D10), or null when it includes no number. */
    classes: { perMonth: number; left: number; resetsAt: string } | null;
    /**
     * An overdue invoice the member can pay online now, through a link made
     * when they press it. Null when nothing is overdue, Payments can't take
     * it online, or an autopay charge is already under way (D13).
     */
    payNow: { total: string; currency: string; dueAt: string | null } | null;
    /** Active, and the business lets members pause (the pause sheet's weeks are the tab's). */
    canPause: boolean;
    canResume: boolean;
    /** Not ended, and not already set to end. */
    canCancel: boolean;
    /**
     * Set to end, and the business takes payment online: "Renew now" pays
     * the next period by its pay link. Absent from an older API.
     */
    canRenew?: boolean;
    /**
     * How its autopay stands (D12): ON (or PAUSED in their UPI app), being
     * set up, or failed; with the method and only the provider's
     * displayable hint. Null: none. Absent from an API older than D12.
     */
    autopay?: AccountAutopay | null;
    /**
     * What turning autopay on pays now (D12): the plan's oldest unpaid
     * invoice, which UPI or card pay in the same window. Null: nothing owed.
     */
    autopayPays?: { total: string; currency: string } | null;
    /**
     * An autopay charge is under way on the plan (D13): "Autopay charge in
     * progress · ‹date›", `at` being when the debit is asked for. "Pay now"
     * is hidden meanwhile. `stays`: still taken if the plan is cancelled or
     * paused now. Null: none. Absent from an API older than D13.
     */
    autopayCharging?: { at: string; stays?: boolean } | null;
    /**
     * When autopay next takes money for this plan (D13B, DEC-065): "Next
     * autopay charge: ‹date›". A charge queued but not yet asked for gives
     * its planned debit; with none queued, the next renewal's by the
     * business's timing. Null: autopay won't charge (none, off, paused, or
     * the plan ends). Absent from an API older than D13B.
     */
    autopayNextCharge?: { at: string } | null;
}

/** A plan's autopay as the member sees it (D12). */
export interface AccountAutopay {
    state: "ON" | "PAUSED" | "PENDING" | "FAILED";
    method: "UPI" | "CARD" | "EMANDATE" | null;
    hint: string | null;
    /**
     * The ₹1 check its set-up took, and whether it is back with them
     * ("Autopay check · ₹1 · Refunded", DEC-064). Null: none was taken.
     * Absent from an API older than D12B.
     */
    check?: AccountAutopayCheck | null;
}

/** The ₹1 autopay check as the member sees it (DEC-064). */
export interface AccountAutopayCheck {
    /** "1.00" */
    amount: string;
    currency: string;
    state: "REFUNDING" | "REFUNDED" | "NOT_REFUNDED";
    refundedAt: string | null;
}

export interface AccountPack {
    name: string;
    credits: number;
    left: number;
    expiresAt: string;
    /** Classes left to use; a used-up pack stays listed until it expires. */
    live: boolean;
}

/** The account's Plan tab (A8): each part read on its own, as Home's are. */
/** A membership that ended, which the member may start again (Renew now). */
export interface AccountEndedPlan {
    ref: string;
    name: string;
    endedOn: string;
    timezone: string;
    /** Renew now is offered: the business takes payment online here. */
    renew: boolean;
    /** The plan as sold today, which Renew now joins; null when not offered. */
    plan: Pick<
        PublicPlan,
        | "id"
        | "name"
        | "description"
        | "price"
        | "currency"
        | "interval"
        | "gst"
    > | null;
}

export interface AccountPlanTab {
    subscriptions: Block<AccountSubscription[]>;
    /** False: the business hides memberships from members (DEC-316). */
    membership: boolean;
    /**
     * Memberships that ended whose plan is still on sale, and that they are
     * not on again: each with Renew now when the business takes payment
     * online, else to renew at the desk. Absent from an older API.
     */
    ended?: AccountEndedPlan[];
    packs: Block<AccountPack[]>;
    /** The weeks a pause may last (2, 4, 8); empty when members can't pause. */
    pauseWeeks: number[];
    /**
     * The ways the business's provider can take autopay (D12), every one
     * it offers; empty when it takes none, and then autopay isn't offered.
     */
    autopayMethods?: ("UPI" | "CARD" | "EMANDATE")[];
    /**
     * The check each method takes to switch autopay on when nothing is
     * owed (DEC-064: UPI and card ₹1, refunded straight away), told before
     * they pick. Absent from an API older than D12B.
     */
    autopayChecks?: Partial<
        Record<
            "UPI" | "CARD" | "EMANDATE",
            { amount: string; currency: string }
        >
    >;
}

/** What a pause, resume or cancel answers: what happened, and the tab now. */
export interface AccountPlanChange {
    message: string;
    tab: AccountPlanTab;
}

export interface AccountClasses {
    membership: {
        plan: string;
        perMonth: number;
        left: number;
        resetsAt: string;
        paused: boolean;
    } | null;
    packs: { name: string; credits: number; left: number; expiresAt: string }[];
}

export interface AccountHome {
    /** Null when the business takes no bookings. */
    nextBooking: Block<AccountBooking | null> | null;
    classes: Block<AccountClasses | null>;
    /** Null when the business doesn't sell. */
    orders: Block<AccountOrder[]> | null;
    plan: Block<AccountPlan | null>;
    /**
     * What changed since they were last here (DEC-142), newest first; none
     * on a first visit. `since` is the visit it counts from.
     */
    changes: Block<AccountChange[]>;
    since: string | null;
    /** Their open invoices, the one due soonest first. */
    invoicesDue: Block<AccountInvoiceDue[]>;
    /** Their places in a class's line; null when the business takes no bookings. */
    waitlist: Block<AccountWaitlistPlace[]> | null;
    /** The courses they hold a seat on. */
    courses: Block<AccountCourse[]>;
    /**
     * This account is on a separate contact until staff link it to the
     * record the business already had (DEC-049, DEC-055): an empty Home
     * says earlier orders and bookings may be waiting for that.
     */
    linkPending: boolean;
    /**
     * Their check-ins (DEC-316): null when the business doesn't show
     * visits. Absent from an API older than DEC-316.
     */
    visits?: Block<AccountVisits> | null;
}

export interface AccountReceipt {
    ref: string;
    number: string;
    issuedAt: string | null;
    paidAt: string | null;
    total: string;
    currency: string;
    /** A registered business's exempt paper (D15), as the pay page says. */
    billOfSupply: boolean;
}

export interface AccountNote {
    ref: string;
    /** What the customer wrote. */
    text: string;
    sentAt: string;
    /** SENT waits for the team; ON_RECORD is on their record. */
    state: "SENT" | "ON_RECORD";
}

/**
 * One message in the customer's thread with the business (A13), as they
 * see it: who it is from — them, or the business, never which staff member
 * — its words and when. Plain text: the site draws it as text, never HTML.
 */
export interface AccountMessage {
    ref: string;
    from: "me" | "business";
    text: string;
    sentAt: string;
}

export interface AccountThread {
    /** Oldest first: the newest ones (`THREAD_ROWS` in threads.service). */
    messages: AccountMessage[];
    /** Older messages exist beyond these. */
    earlier: boolean;
}

// ---- Serializers ------------------------------------------------------------

interface Named {
    firstName: string | null;
    lastName: string | null;
}

export function personName(p: Named): string | null {
    const name = [p.firstName, p.lastName]
        .map((part) => part?.trim() ?? "")
        .filter(Boolean)
        .join(" ");
    return name || null;
}

function blankToNull(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}

export function accountView(input: {
    account: { email: string | null; phoneE164?: string | null };
    contact: Named & { phone: string | null; gstin?: string | null };
    businessName: string;
    tabs: AccountTab[];
    offers: { appointments: boolean; orders: boolean; plans: boolean };
    bookingsLabel: "Bookings" | "Appointments";
    healthNotes: boolean;
    notesKind?: NotesKind;
    unreadMessages: number;
}): AccountView {
    return {
        name: personName(input.contact),
        email: input.account.email,
        phone: blankToNull(input.contact.phone),
        signInPhone: input.account.phoneE164 ?? null,
        ...(input.contact.gstin !== undefined && {
            gstin: input.contact.gstin,
        }),
        businessName: input.businessName,
        tabs: input.tabs.map((t) => ({ key: t.key, label: t.label })),
        offers: {
            appointments: input.offers.appointments,
            orders: input.offers.orders,
            plans: input.offers.plans,
        },
        bookingsLabel: input.bookingsLabel,
        healthNotes: input.healthNotes,
        notesKind: input.notesKind ?? "general",
        unreadMessages: Math.max(0, Math.trunc(input.unreadMessages)),
    };
}

export function bookingView(row: {
    id: string;
    startAt: Date;
    endAt: Date;
    timezone: string;
    locationType: string | null;
    service: { name: string };
    staff: { name: string } | null;
}): AccountBooking {
    return {
        ref: row.id,
        service: row.service.name,
        startAt: row.startAt.toISOString(),
        endAt: row.endAt.toISOString(),
        timezone: row.timezone,
        staff: row.staff?.name ?? null,
        online:
            row.locationType === "ONLINE"
                ? true
                : row.locationType === "IN_PERSON"
                  ? false
                  : null,
    };
}

/** What a line's product photo is read from. */
export interface PhotoRow {
    images?: { url: string; alt: string }[];
}

/** The product's first photo, or null (U2). */
export function linePhoto(
    product: PhotoRow | null | undefined,
): AccountLinePhoto | null {
    const first = product?.images?.[0];
    if (!first?.url) return null;
    return { url: first.url, alt: first.alt.trim() || null };
}

/** How many lines an order row lists by name. */
export const ORDER_ROW_ITEMS = 3;

/**
 * An order row. Its status is the step its own fulfilment type is at
 * ("Preparing", "Ready"), or how it ended ("Collected", "Refunded"), from
 * the same table the Track reads (`account-track.ts`, A7).
 */
export function orderView(row: {
    id: string;
    orderId: string;
    createdAt: Date;
    total: { toString(): string };
    currency: string;
    status: string;
    paymentStatus: string;
    stage: string;
    fulfilment: string;
    items: {
        quantity: number;
        product: ({ name: string } & PhotoRow) | null;
        service?: { name: string } | null;
    }[];
    _count: { items: number };
}): AccountOrder {
    const track = orderTrack({
        number: row.orderId,
        placedAt: row.createdAt,
        fulfilment: row.fulfilment,
        stage: row.stage,
        status: row.status,
        paymentStatus: row.paymentStatus,
        courierName: null,
        trackingNumber: null,
    });
    const listed = row.items.slice(0, ORDER_ROW_ITEMS);
    return {
        ref: row.id,
        number: row.orderId,
        placedAt: row.createdAt.toISOString(),
        total: toMoneyString(row.total),
        currency: row.currency,
        open: track.state === "open",
        status: track.status,
        fulfilment: track.fulfilment,
        items: listed.map((i) => ({
            // A treatment's line bills a service, not a product (E9).
            name: lineName(i) ?? "",
            quantity: i.quantity,
            photo: linePhoto(i.product),
        })),
        moreItems: Math.max(0, row._count.items - listed.length),
    };
}

/** A link staff typed, only when it is http(s): never a script or data URL. */
export function webLink(value: string | null): string | null {
    const text = value?.trim();
    if (!text) return null;
    try {
        const url = new URL(text);
        return url.protocol === "https:" || url.protocol === "http:"
            ? url.toString()
            : null;
    } catch {
        return null;
    }
}

interface VisitRow {
    visitNumber: number | null;
    startAt: Date;
    timezone: string;
    status: string;
    outcome: string | null;
}

/**
 * A treatment's visits (E9): each booked, done or missed, and those not
 * booked yet. A cancelled visit leaves its number free, so the booking
 * that stands for it now is the one shown.
 */
export function visitsView(
    total: number,
    bookings: readonly VisitRow[],
): AccountOrderVisit[] {
    const live = new Map<number, VisitRow>();
    for (const b of bookings) {
        if (b.visitNumber === null || b.status !== "CONFIRMED") continue;
        live.set(b.visitNumber, b);
    }
    const count = Math.max(total, 0, ...live.keys());
    const visits: AccountOrderVisit[] = [];
    for (let n = 1; n <= count; n++) {
        const b = live.get(n);
        visits.push(
            b
                ? {
                      number: n,
                      startAt: b.startAt.toISOString(),
                      timezone: b.timezone,
                      state:
                          b.outcome === "ATTENDED"
                              ? "done"
                              : b.outcome === "NO_SHOW"
                                ? "missed"
                                : "booked",
                  }
                : {
                      number: n,
                      startAt: null,
                      timezone: null,
                      state: "to-book",
                  },
        );
    }
    return visits;
}

/**
 * One order and its Track (A7). `offered` is each line's listing for Order
 * again, in line order (`account-reorder.ts`); absent, none is offered.
 */
export function orderDetailView(
    row: {
        id: string;
        orderId: string;
        createdAt: Date;
        total: { toString(): string };
        currency: string;
        status: string;
        paymentStatus: string;
        stage: string;
        fulfilment: string;
        courierName: string | null;
        trackingNumber: string | null;
        trackingUrl: string | null;
        items: {
            quantity: number;
            productId: string | null;
            serviceId: string | null;
            variantId?: string | null;
            product: ({ name: string } & PhotoRow) | null;
            service: { name: string; visits: number } | null;
        }[];
        bookings: VisitRow[];
        /** Its paid invoice, newest first; at most the first is read. */
        invoices: { id: string }[];
        /** The storefront's settings, for a pick-up's place (UX-025). */
        store?: {
            settings: {
                kind: string | null;
                address: string | null;
                openingHours?: unknown;
            } | null;
        } | null;
    },
    offered: readonly (string | null)[] = [],
): AccountOrderDetail {
    const collectFrom =
        typeOf(row.fulfilment) === "PICKUP"
            ? pickupPlaceOf(row.store?.settings)
            : null;
    const track = orderTrack({
        collectFrom: collectFrom?.address ?? null,
        number: row.orderId,
        placedAt: row.createdAt,
        fulfilment: row.fulfilment,
        stage: row.stage,
        status: row.status,
        paymentStatus: row.paymentStatus,
        courierName: row.courierName,
        trackingNumber: row.trackingNumber,
    });
    const courierName = blankToNull(row.courierName);
    const trackingNumber = blankToNull(row.trackingNumber);
    const trackingUrl = webLink(row.trackingUrl);
    const byCourier = goesByCourier(row.fulfilment, row.stage as OrderStage);
    return {
        ref: row.id,
        number: row.orderId,
        placedAt: row.createdAt.toISOString(),
        total: toMoneyString(row.total),
        currency: row.currency,
        fulfilment: track.fulfilment,
        state: track.state,
        status: track.status,
        lines: row.items.map((i, at): AccountOrderLine => {
            const service = isServiceLine(i);
            const listingId = service ? null : (offered[at] ?? null);
            return {
                name: lineName(i) ?? "",
                quantity: i.quantity,
                kind: service ? "service" : "product",
                visits:
                    service && i.service
                        ? visitsView(i.service.visits, row.bookings)
                        : null,
                photo: service ? null : linePhoto(i.product),
                productId: service ? null : i.productId,
                variantId: service ? null : (i.variantId ?? null),
                listingId,
                offered: listingId !== null,
            };
        }),
        steps: track.steps,
        courier:
            byCourier && (courierName || trackingNumber || trackingUrl)
                ? { name: courierName, trackingNumber, trackingUrl }
                : null,
        refund: track.state === "refunded" ? REFUND_LINE : null,
        receipt: row.invoices[0]?.id ?? null,
        collectFrom,
    };
}

export function planView(row: {
    id: string;
    status: string;
    price: { toString(): string };
    currency: string;
    interval: string;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd: boolean;
    pausedUntil: Date | null;
    timezone: string;
    plan: { name: string };
    /** The GST on a renewal, worked out by the caller (`sale-price.ts`). */
    gst?: GstOnPrice | null;
    /** The day it is paid up to (`renew-paid.ts`): the end, when ending. */
    paidUpTo: Date;
}): AccountPlan {
    const paused = row.status === "PAUSED";
    return {
        timezone: row.timezone,
        ref: row.id,
        name: row.plan.name,
        price: toMoneyString(row.price),
        currency: row.currency,
        gst: row.gst ?? null,
        interval: row.interval,
        status: paused ? "PAUSED" : "ACTIVE",
        renewsAt:
            paused || row.cancelAtPeriodEnd
                ? null
                : row.currentPeriodEnd.toISOString(),
        pausedUntil: paused ? (row.pausedUntil?.toISOString() ?? null) : null,
        endsAt: row.cancelAtPeriodEnd ? row.paidUpTo.toISOString() : null,
        paidUpTo: row.paidUpTo.toISOString(),
    };
}

export function packView(row: {
    credits: number;
    used: number;
    expiresAt: Date;
    pack: { name: string };
}): AccountClasses["packs"][number] {
    return {
        name: row.pack.name,
        credits: row.credits,
        left: Math.max(0, row.credits - row.used),
        expiresAt: row.expiresAt.toISOString(),
    };
}

export function subscriptionView(input: {
    row: Parameters<typeof planView>[0];
    classes: { perMonth: number; left: number; resetsAt: string } | null;
    payNow: {
        total: { toString(): string };
        currency: string;
        dueAt: Date | null;
    } | null;
    membersCanPause: boolean;
}): AccountSubscription {
    const plan = planView(input.row);
    const { row } = input;
    return {
        ...plan,
        classes: input.classes
            ? {
                  perMonth: input.classes.perMonth,
                  left: input.classes.left,
                  resetsAt: input.classes.resetsAt,
              }
            : null,
        payNow: input.payNow
            ? {
                  total: toMoneyString(input.payNow.total),
                  currency: input.payNow.currency,
                  dueAt: input.payNow.dueAt?.toISOString() ?? null,
              }
            : null,
        canPause: row.status === "ACTIVE" && input.membersCanPause,
        canResume: row.status === "PAUSED",
        canCancel: row.status === "PAUSED" || !row.cancelAtPeriodEnd,
    };
}

export function accountPackView(row: {
    credits: number;
    used: number;
    expiresAt: Date;
    pack: { name: string };
}): AccountPack {
    const view = packView(row);
    return { ...view, live: view.left > 0 };
}

/** "18 Oct 2026", as the day falls in the plan's own zone. */
function planDay(at: Date, timezone: string): string {
    return DateTime.fromJSDate(at, { zone: timezone }).toFormat("d LLL yyyy");
}

/** What the member reads after an action on their plan (A8). */
export const planMessages = {
    paused(
        until: Date | null,
        timezone: string,
        /** An autopay payment for this period is on its way already. */
        paymentComing = false,
    ): string {
        const charged = paymentComing
            ? "The autopay payment already on its way will still be taken; nothing else is charged till then."
            : "Nothing is charged till then.";
        return until
            ? `Paused until ${planDay(until, timezone)}. ${charged}`
            : "Paused. Nothing is charged until you resume.";
    },
    resumed(
        restarted: boolean,
        renewsAt: Date,
        timezone: string,
        ends = false,
    ): string {
        if (ends) {
            return `Resumed. Your plan ends on ${planDay(renewsAt, timezone)}.`;
        }
        return restarted
            ? `Resumed. Your plan starts again today and renews on ${planDay(renewsAt, timezone)}.`
            : `Resumed. Your next payment is on ${planDay(renewsAt, timezone)}.`;
    },
    cancelled(
        outcome: "scheduled" | "already" | "now",
        endsAt: Date,
        timezone: string,
        paymentComing = false,
    ): string {
        const charged = paymentComing
            ? "The autopay payment already on its way will still be taken, and nothing after it."
            : "Nothing more is charged.";
        if (outcome === "now") return `Cancelled. ${charged}`;
        const on = planDay(endsAt, timezone);
        return outcome === "already"
            ? `Your plan is already set to end on ${on}. ${charged}`
            : `Cancelled. You keep it until ${on}. ${charged}`;
    },
};

export function receiptView(row: {
    id: string;
    number: string | null;
    issuedAt: Date | null;
    paidAt: Date | null;
    total: { toString(): string };
    currency: string;
    kind: string;
    sellerGstin: string | null;
    lines: { gstRate: { toString(): string } | null }[];
}): AccountReceipt {
    return {
        ref: row.id,
        number: row.number ?? "",
        issuedAt: row.issuedAt?.toISOString() ?? null,
        paidAt: row.paidAt?.toISOString() ?? null,
        total: toMoneyString(row.total),
        currency: row.currency,
        billOfSupply: isBillOfSupply(row),
    };
}

export function noteView(row: {
    id: string;
    label: string;
    detail: string | null;
    status: string;
    createdAt: Date;
}): AccountNote {
    return {
        ref: row.id,
        text: row.detail ?? row.label,
        sentAt: row.createdAt.toISOString(),
        state: row.status === "ACTIVE" ? "ON_RECORD" : "SENT",
    };
}

export function messageView(row: {
    id: string;
    author: string;
    body: string;
    createdAt: Date;
}): AccountMessage {
    return {
        ref: row.id,
        from: row.author === "CUSTOMER" ? "me" : "business",
        text: row.body,
        sentAt: row.createdAt.toISOString(),
    };
}
