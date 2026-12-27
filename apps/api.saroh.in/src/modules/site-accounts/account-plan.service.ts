import {
    ConflictException,
    ForbiddenException,
    Inject,
    Injectable,
    NotFoundException,
    Optional,
} from "@nestjs/common";
import { prisma } from "@saroh/database";

import { toMinor, toMoneyString } from "../../common/money";
import { planStartsSubscriptions } from "../billing/online-payments-plan";
import { takesOnlinePayment } from "../bookings/public-booking-page";
import { payLinkUrlFor } from "../invoices/pay-link-url";
import type { RatedSale } from "../invoices/sale-price";
import { RATED_SALE_SELECT, saleChargeInTx } from "../invoices/sale-price";
import { toCents } from "../invoices/totals";
import { AutopayService } from "../payments/autopay.service";
import { subscriptionChargesUnderWay } from "../payments/charge-under-way";
import { MandateChargesService } from "../payments/mandate-charges.service";
import type { MandateMethod } from "../payments/providers/provider.port";
import { ALLOWANCE_SELECT } from "../subscriptions/classes-allowance";
import type { PauseWeeks } from "../subscriptions/dto";
import { PAUSE_WEEKS } from "../subscriptions/dto";
import {
    overdueInvoiceOf,
    takesPaymentOnline,
} from "../subscriptions/member-invoices";
import { nextAutopayCharge } from "../subscriptions/next-autopay-charge";
import { paidUpTo } from "../subscriptions/paid-up-to";
import { paymentsOffered } from "../subscriptions/public-plans.service";
import { membersCanPause } from "../subscriptions/subscription-settings";
import type {
    CustomerScope,
    RenewQuote,
} from "../subscriptions/subscriptions.service";
import { SubscriptionsService } from "../subscriptions/subscriptions.service";
import { membershipMonth } from "./account-home-reads";
import { block } from "./account-home.service";
import { PAY_DIRECT } from "./account-invoices.controller";
import type {
    AccountEndedPlan,
    AccountPack,
    AccountPlanChange,
    AccountPlanTab,
    AccountSubscription,
} from "./customer-view";
import {
    accountPackView,
    planMessages,
    subscriptionView,
} from "./customer-view";
import { memberShows } from "./member-account-settings";

/**
 * The account's Plan tab (round-2 plan A, A8; ADR-011): the member's plans
 * and packs, and what they may do to a plan themselves — pause for 2, 4 or
 * 8 weeks (when the business lets them), resume, cancel at the period's
 * end, and pay an overdue invoice through a fresh link. There is no plan
 * change (default 8) and no autopay until D12.
 *
 * Every action finds the subscription by id **and** the signed-in
 * customer's contact (`SubscriptionsService.*ForCustomer`), so another
 * customer's plan — even in the same business — is a 404, and each change
 * is recorded in the subscription's log (D9) as the customer, from their
 * account. Everything leaves through `customer-view.ts`.
 */

/**
 * Whether an autopay charge is under way on an invoice (D13), when "Pay now"
 * is hidden and a pay-link request is a 409. `SubscriptionsModule` provides
 * the real check (`payments/charge-under-way.ts`); a spec that builds this
 * by hand gets "never".
 */
export const AUTOPAY_CHARGE_PENDING = Symbol("AUTOPAY_CHARGE_PENDING");
export type AutopayChargePending = (
    organizationId: string,
    invoiceId: string,
) => Promise<boolean>;
export const NO_AUTOPAY_YET: AutopayChargePending = () =>
    Promise.resolve(false);

/** The most plans the tab lists; a person is rarely on more than one. */
const PLAN_ROWS = 10;
/** The most packs the tab lists, soonest to expire first. */
const PACK_ROWS = 20;

/** Said when the business has turned members' pausing off (403). */
export const PAUSE_OFF =
    "Pausing from your account is off. Ask the business to pause your plan.";

@Injectable()
export class AccountPlanService {
    constructor(
        private readonly subscriptions: SubscriptionsService,
        @Optional()
        @Inject(AUTOPAY_CHARGE_PENDING)
        private readonly chargePending: AutopayChargePending = NO_AUTOPAY_YET,
        // Autopay on My plan (D12); absent where a test builds this by hand.
        @Optional() private readonly autopay?: AutopayService,
        // "Next autopay charge" (D13B); absent, none is said.
        @Optional() private readonly charges?: MandateChargesService,
    ) {}

    // ---- Reading ---------------------------------------------------------

    async tab(
        member: CustomerScope,
        now: Date = new Date(),
    ): Promise<AccountPlanTab> {
        const [pausing, shows] = await Promise.all([
            membersCanPause(member.organizationId),
            // What the business shows its members (DEC-316).
            memberShows(prisma, member.organizationId),
        ]);
        const none = Promise.resolve({ ok: true as const, value: [] });
        const [subscriptions, packs] = await Promise.all([
            shows.membership
                ? block("plan-subscriptions", () =>
                      this.plans(member, pausing, now, shows.payOnline),
                  )
                : none,
            shows.packs
                ? block("plan-packs", () => this.packs(member, now))
                : none,
        ]);
        const ended = shows.membership
            ? await this.ended(member, subscriptions, shows.payOnline)
            : [];
        const autopayMethods = await this.autopayMethods(
            member,
            (subscriptions.ok && subscriptions.value.length > 0) ||
                ended.some((e) => e.plan),
        );
        return {
            subscriptions,
            membership: shows.membership,
            ended,
            packs,
            pauseWeeks: pausing ? [...PAUSE_WEEKS] : [],
            autopayMethods,
            autopayChecks: await this.autopayChecks(
                member,
                subscriptions,
                autopayMethods,
            ),
        };
    }

    /**
     * The ₹1 check each offered method takes with nothing owed (DEC-064),
     * so the sheet says so before they pick. None when autopay isn't
     * offered; a provider that can't say is none, never a guess.
     */
    private async autopayChecks(
        member: CustomerScope,
        subscriptions: AccountPlanTab["subscriptions"],
        methods: MandateMethod[],
    ): Promise<AccountPlanTab["autopayChecks"]> {
        if (!this.autopay || methods.length === 0) return {};
        const currency =
            (subscriptions.ok ? subscriptions.value[0]?.currency : null) ??
            "INR";
        return this.autopay
            .checks(member.organizationId, currency)
            .catch(() => ({}));
    }

    /**
     * What the business's provider can take autopay with (D12), asked only
     * when the member has a plan to put it on, or one to join again. A
     * provider that can't say offers none.
     */
    private async autopayMethods(
        member: CustomerScope,
        hasPlan: boolean,
    ): Promise<MandateMethod[]> {
        if (!this.autopay || !hasPlan) return [];
        // Autopay is a way to pay: only while Payments is on (DEC-057).
        if (!(await paymentsOffered(member.organizationId))) return [];
        return this.autopay.offer(member.organizationId).catch(() => []);
    }

    /** The member's live plans (on or paused), newest first. */
    private async plans(
        member: CustomerScope,
        pausing: boolean,
        now: Date,
        payShown: boolean,
    ): Promise<AccountSubscription[]> {
        const { organizationId, contactId } = member;
        const [rows, online] = await Promise.all([
            prisma.customerSubscription.findMany({
                where: {
                    organizationId,
                    contactId,
                    status: { in: ["ACTIVE", "PAUSED"] },
                },
                orderBy: { createdAt: "desc" },
                take: PLAN_ROWS,
                select: {
                    id: true,
                    organizationId: true,
                    planId: true,
                    pendingPlanId: true,
                    status: true,
                    price: true,
                    currency: true,
                    interval: true,
                    timezone: true,
                    currentPeriodEnd: true,
                    cancelAtPeriodEnd: true,
                    pausedAt: true,
                    pausedUntil: true,
                    ...ALLOWANCE_SELECT,
                    plan: {
                        select: {
                            name: true,
                            classesPerMonth: true,
                            ...RATED_SALE_SELECT,
                        },
                    },
                },
            }),
            payShown
                ? takesPaymentOnline(prisma, organizationId)
                : Promise.resolve(false),
        ]);
        const [charging, ends] = await Promise.all([
            subscriptionChargesUnderWay(
                prisma,
                organizationId,
                rows.map((r) => r.id),
                now,
            ),
            paidUpTo(prisma, organizationId, rows),
        ]);
        return Promise.all(
            rows.map(async (row) => {
                const [month, overdue] = await Promise.all([
                    membershipMonth(organizationId, row, now),
                    online
                        ? overdueInvoiceOf(prisma, member, row.id, now)
                        : Promise.resolve(null),
                ]);
                const underWay = charging.get(row.id) ?? null;
                const paidTo = ends.get(row.id) ?? row.currentPeriodEnd;
                // What the next renewal comes to, GST and all.
                const renewal = await saleChargeInTx(
                    prisma,
                    organizationId,
                    toMinor(row.price),
                    row.plan,
                );
                const payNow =
                    overdue &&
                    !underWay &&
                    !(await this.chargePending(organizationId, overdue.id))
                        ? overdue
                        : null;
                const [line, owed] = this.autopay
                    ? await Promise.all([
                          this.autopay.line(organizationId, row.id),
                          prisma.invoice.findFirst({
                              where: {
                                  organizationId,
                                  subscriptionId: row.id,
                                  status: "ISSUED",
                              },
                              orderBy: [{ dueAt: "asc" }, { issuedAt: "asc" }],
                              select: { total: true, currency: true },
                          }),
                      ])
                    : [null, null];
                const nextCharge =
                    line?.state === "ON" || underWay
                        ? await nextAutopayCharge(
                              this.charges,
                              row,
                              underWay,
                              now,
                          )
                        : null;
                return {
                    ...subscriptionView({
                        row: { ...row, gst: renewal.gst, paidUpTo: paidTo },
                        classes: month,
                        payNow,
                        membersCanPause: pausing,
                    }),
                    // Ending: Renew now pays the next period by its link,
                    // unless that period is paid already.
                    canRenew:
                        online &&
                        row.status === "ACTIVE" &&
                        row.cancelAtPeriodEnd &&
                        paidTo.getTime() === row.currentPeriodEnd.getTime(),
                    autopay: line
                        ? {
                              state: line.state,
                              method: line.method,
                              hint: line.hint,
                              check: line.check,
                          }
                        : null,
                    autopayCharging: underWay
                        ? {
                              at: underWay.at.toISOString(),
                              stays: underWay.stays,
                          }
                        : null,
                    autopayNextCharge: nextCharge
                        ? { at: nextCharge.toISOString() }
                        : null,
                    autopayPays: owed
                        ? {
                              total: toMoneyString(owed.total),
                              currency: owed.currency,
                          }
                        : null,
                };
            }),
        );
    }

    /**
     * Ended memberships the member may start again: the plan still on sale,
     * and not one they are on now. Renew now only while payment is taken
     * online, and then with the plan as sold today: they pay first, through
     * the same join as anyone new. Otherwise the card still says it ended
     * (the scan page sends an ended member here), and they renew at the desk.
     */
    private async ended(
        member: CustomerScope,
        live: Awaited<ReturnType<AccountPlanService["tab"]>>["subscriptions"],
        payOnline: boolean,
    ): Promise<AccountEndedPlan[]> {
        if (!live.ok) return [];
        // The join's own conditions, so it is never offered then refused.
        const renew =
            payOnline &&
            (await takesOnlinePayment(member.organizationId)) &&
            (await planStartsSubscriptions(member.organizationId));
        const rows = await prisma.customerSubscription.findMany({
            where: {
                organizationId: member.organizationId,
                contactId: member.contactId,
                status: "CANCELLED",
                plan: { status: "ACTIVE" },
            },
            orderBy: { updatedAt: "desc" },
            take: PLAN_ROWS,
            select: {
                id: true,
                planId: true,
                timezone: true,
                cancelledAt: true,
                updatedAt: true,
                plan: {
                    select: {
                        id: true,
                        name: true,
                        description: true,
                        price: true,
                        currency: true,
                        interval: true,
                        ...RATED_SALE_SELECT,
                    },
                },
            },
        });
        const on = new Set(
            (
                await prisma.customerSubscription.findMany({
                    where: {
                        organizationId: member.organizationId,
                        contactId: member.contactId,
                        status: { in: ["ACTIVE", "PAUSED"] },
                    },
                    select: { planId: true },
                })
            ).map((r) => r.planId),
        );
        const seen = new Set<string>();
        const out: AccountEndedPlan[] = [];
        for (const r of rows) {
            if (out.length === 3) break;
            if (on.has(r.planId) || seen.has(r.planId)) continue;
            seen.add(r.planId);
            out.push({
                ref: r.id,
                name: r.plan.name,
                endedOn: (r.cancelledAt ?? r.updatedAt).toISOString(),
                timezone: r.timezone,
                renew,
                plan: renew ? await this.planOnSale(member, r.plan) : null,
            });
        }
        return out;
    }

    /** A plan as the Prices page lists it: today's price, and its GST. */
    private async planOnSale(
        member: CustomerScope,
        plan: RatedSale & {
            id: string;
            name: string;
            description: string | null;
            price: { toString(): string };
            currency: string;
            interval: string;
        },
    ): Promise<NonNullable<AccountEndedPlan["plan"]>> {
        const price = toMoneyString(plan.price);
        const { gst } = await saleChargeInTx(
            prisma,
            member.organizationId,
            toCents(price),
            plan,
        );
        return {
            id: plan.id,
            name: plan.name,
            description: plan.description?.trim() ? plan.description : null,
            price,
            currency: plan.currency,
            interval: plan.interval,
            gst,
        };
    }

    /**
     * Packs not yet expired, with what is left. A used-up pack stays listed
     * ("Used up") until it expires, as the design shows it.
     */
    private async packs(
        member: CustomerScope,
        now: Date,
    ): Promise<AccountPack[]> {
        const rows = await prisma.packPurchase.findMany({
            where: {
                organizationId: member.organizationId,
                contactId: member.contactId,
                expiresAt: { gt: now },
            },
            orderBy: { expiresAt: "asc" },
            take: PACK_ROWS,
            select: {
                credits: true,
                expiresAt: true,
                pack: { select: { name: true } },
                _count: {
                    select: {
                        redemptions: { where: { reversedAt: null } },
                    },
                },
            },
        });
        return rows.map((p) =>
            accountPackView({
                credits: p.credits,
                used: p._count.redemptions,
                expiresAt: p.expiresAt,
                pack: p.pack,
            }),
        );
    }

    // ---- Changing --------------------------------------------------------

    /** Pause for 2, 4 or 8 weeks; 403 when the business has pausing off. */
    async pause(
        member: CustomerScope,
        id: string,
        weeks: PauseWeeks,
    ): Promise<AccountPlanChange> {
        await this.membershipShown(member);
        if (!(await membersCanPause(member.organizationId))) {
            // Found first, so another person's plan stays a 404 either way.
            await this.own(member, id);
            throw new ForbiddenException({
                message: PAUSE_OFF,
                details: { reason: "pause-off" },
            });
        }
        const done = await this.subscriptions.pauseForCustomer(
            member,
            id,
            weeks,
        );
        return this.changed(
            member,
            planMessages.paused(
                done.pausedUntil,
                done.timezone,
                await this.paymentComing(member, id),
            ),
        );
    }

    async resume(
        member: CustomerScope,
        id: string,
    ): Promise<AccountPlanChange> {
        await this.membershipShown(member);
        const done = await this.subscriptions.resumeForCustomer(member, id);
        return this.changed(
            member,
            planMessages.resumed(
                done.restarted,
                done.renewsAt,
                done.timezone,
                done.ends,
            ),
        );
    }

    /** At the period's end; one already set to end is a no-op, said so. */
    async cancel(
        member: CustomerScope,
        id: string,
    ): Promise<AccountPlanChange> {
        await this.membershipShown(member);
        const done = await this.subscriptions.cancelForCustomer(member, id);
        return this.changed(
            member,
            planMessages.cancelled(
                done.outcome,
                done.endsAt,
                done.timezone,
                await this.paymentComing(member, id),
            ),
        );
    }

    /**
     * "Pay now": a new pay link for the plan's oldest overdue invoice, made
     * now, so the member never sees an old one. The site sends them to it.
     */
    async payLink(member: CustomerScope, id: string): Promise<{ url: string }> {
        const shows = await this.membershipShown(member);
        if (!shows.payOnline) throw new ConflictException(PAY_DIRECT);
        const { token } = await this.subscriptions.payLinkForCustomer(
            member,
            id,
            (invoiceId) => this.chargePending(member.organizationId, invoiceId),
        );
        return { url: await payLinkUrlFor(member.organizationId, token) };
    }

    /** What Renew now would do, for the member's confirm. */
    async renewQuote(member: CustomerScope, id: string): Promise<RenewQuote> {
        await this.membershipShown(member);
        return this.subscriptions.renewQuoteForCustomer(member, id);
    }

    /**
     * Renew now from the account: the renewal invoice is made through the
     * subscription's own path, and the member pays it by its pay link (the
     * site sends them there). Pressed twice, nothing new is made. A business
     * that takes no payment online is asked directly (409).
     */
    async renew(
        member: CustomerScope,
        id: string,
    ): Promise<{ url: string | null }> {
        const shows = await this.membershipShown(member);
        if (
            !shows.payOnline ||
            !(await takesPaymentOnline(prisma, member.organizationId))
        ) {
            throw new ConflictException(PAY_DIRECT);
        }
        const done = await this.subscriptions.renewForCustomer(member, id);
        return {
            url: done.token
                ? await payLinkUrlFor(member.organizationId, done.token)
                : null,
        };
    }

    /** An autopay debit already on its way: still taken after a change. */
    private async paymentComing(
        member: CustomerScope,
        id: string,
    ): Promise<boolean> {
        const charging = await subscriptionChargesUnderWay(
            prisma,
            member.organizationId,
            [id],
        );
        return charging.has(id);
    }

    private async changed(
        member: CustomerScope,
        message: string,
    ): Promise<AccountPlanChange> {
        return { message, tab: await this.tab(member) };
    }

    /**
     * A plan hidden from members (DEC-316) isn't there to change from the
     * account: a 404, as another person's is.
     */
    private async membershipShown(member: CustomerScope) {
        const shows = await memberShows(prisma, member.organizationId);
        if (!shows.membership) {
            throw new NotFoundException("Subscription not found");
        }
        return shows;
    }

    /** The member's own subscription, or a 404 as the service's lock says. */
    private async own(member: CustomerScope, id: string): Promise<void> {
        const found = await prisma.customerSubscription.findFirst({
            where: {
                id,
                organizationId: member.organizationId,
                contactId: member.contactId,
            },
            select: { id: true },
        });
        if (!found) throw new NotFoundException("Subscription not found");
    }
}
