import { BadRequestException, Injectable } from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { recordableChanges } from "../audit/audit-changes";
import {
    AuditAction,
    auditMetadata,
    AuditOutcome,
} from "../audit/audit.service";
import { noticeSampleDetails } from "../communications/customer-emails/notice-defaults";
import { emailRoute } from "../communications/email-route";
import { noticeOn } from "../communications/notice-settings";
import { allows } from "../organizations/organization-policy";
import { recordBusinessRulesInTx } from "../staff/rules-history";
import { requireBookingPower } from "./booking-access";
import { BookingEventType } from "./booking-event-type";
import {
    BOOKING_RULES_SELECT,
    bookingRulesOf,
    loadBookingRules,
} from "./booking-rules";
import type { ReminderSettings } from "./reminder-settings";
import {
    DEFAULT_REMINDER_SETTINGS,
    mergeReminderSettings,
    RECOMMENDED_FREE_CANCEL_HOURS,
    reminderSettings,
} from "./reminder-settings";
import type { UpdateReminderSettingsDto } from "./reminder-settings.dto";

const DAY = 86_400_000;

/** What Bookings › Reminders draws (boards FD-VG3-3, FD-VG3-1B). */
export interface ReminderSettingsView {
    settings: ReminderSettings;
    /** The Recommended picks, for the "Recommended" tags. */
    recommended: ReminderSettings & { freeCancelHours: number };
    /** The free-cancel rule; null: none set. */
    freeCancelHours: number | null;
    /** Each reminder's switch, as Emails has it (changed there). */
    reminders: { dayBefore: boolean; soon: boolean };
    email: { connected: boolean };
    whatsapp: { connected: boolean };
    /** For the preview: the business's name, address and a coach. */
    preview: {
        business: string;
        address: string | null;
        coach: string | null;
        /** The day-before email's sample details, with these choices. */
        details: Record<string, string>;
    };
    /** Any class or bookable service yet: none is the empty state. */
    hasServices: boolean;
    /** Last 30 days. */
    stats: { sent: number; moved: number; cancelledInTime: number };
    /** Owner and Admin change these; anyone else reads them. */
    canChange: boolean;
}

/**
 * Bookings › Reminders (DEC-312, DEC-314): what a business's reminders let
 * members do and show. Anyone who sees bookings reads it; changing it is
 * `service:write` (Owner and Admin), as the booking rules are, since it
 * changes what every member sees. A row is written only on the first
 * change; each change lands in the business's history.
 */
@Injectable()
export class ReminderSettingsService {
    async read(
        ctx: OrganizationContext,
        now: Date = new Date(),
    ): Promise<ReminderSettingsView> {
        requireBookingPower(ctx, "booking:read");
        const org = ctx.organizationId;
        const since = new Date(now.getTime() - 30 * DAY);
        const [
            settings,
            rules,
            dayBefore,
            soon,
            provider,
            channel,
            profile,
            business,
            coach,
            services,
            notices,
        ] = await Promise.all([
            reminderSettings(prisma, org),
            loadBookingRules(prisma, org),
            noticeOn(prisma, org, "REMINDER_DAY_BEFORE"),
            noticeOn(prisma, org, "REMINDER_SOON"),
            emailRoute(prisma, org),
            prisma.messageChannel.findFirst({
                where: {
                    organizationId: org,
                    kind: "WHATSAPP",
                    status: { in: ["CONNECTED", "ATTENTION"] },
                },
                select: { id: true },
            }),
            prisma.businessProfile.findUnique({
                where: { organizationId: org },
                select: { addressLine1: true, addressLine2: true, city: true },
            }),
            prisma.organization.findUnique({
                where: { id: org },
                select: { name: true },
            }),
            prisma.staffMember.findFirst({
                where: { organizationId: org },
                orderBy: { createdAt: "asc" },
                select: { name: true },
            }),
            prisma.service.count({
                where: { organizationId: org, deletedAt: null },
            }),
            prisma.customerNotice.findMany({
                where: {
                    organizationId: org,
                    kind: { in: ["BOOKING_REMINDER", "BOOKING_REMINDER_SOON"] },
                    createdAt: { gte: since },
                    bookingId: { not: null },
                },
                select: { bookingId: true, createdAt: true },
                take: 5000,
            }),
        ]);
        const stats = await reminderStats(org, notices);
        const name = business?.name ?? "";
        const address =
            [profile?.addressLine1, profile?.addressLine2, profile?.city]
                .map((x) => x?.trim())
                .filter(Boolean)
                .join(", ") || null;
        return {
            settings,
            recommended: {
                ...DEFAULT_REMINDER_SETTINGS,
                freeCancelHours: RECOMMENDED_FREE_CANCEL_HOURS,
            },
            freeCancelHours: rules.freeCancelHours,
            reminders: { dayBefore, soon },
            email: { connected: provider !== null },
            whatsapp: { connected: channel !== null },
            preview: {
                business: name,
                address,
                coach: coach?.name ?? null,
                details: noticeSampleDetails(
                    "BOOKING_REMINDER",
                    "INR",
                    name || "Your business",
                    {
                        // No coach yet: the sample's stands in.
                        ...(settings.showCoach
                            ? coach && { staff: coach.name }
                            : { staff: null }),
                        address: settings.showAddress ? address : null,
                        ownLine: settings.showOwnLine ? settings.ownLine : null,
                        links: settings.links,
                        freeCancelHours: rules.freeCancelHours,
                    },
                ),
            },
            hasServices: services > 0,
            stats,
            canChange: allows(ctx, "service:write"),
        };
    }

    async update(
        ctx: OrganizationContext,
        dto: UpdateReminderSettingsDto,
    ): Promise<ReminderSettingsView> {
        requireBookingPower(
            ctx,
            "service:write",
            "Only the owner or an admin can change reminders.",
        );
        const org = ctx.organizationId;
        const { freeCancelHours, ...patch } = dto;
        await prisma.$transaction(async (tx) => {
            const before = await reminderSettings(tx, org);
            const merged = mergeReminderSettings(before, patch);
            if ("problem" in merged) {
                throw new BadRequestException({
                    message: merged.problem,
                    details: { field: merged.field },
                });
            }
            const next = merged.settings;
            const data = { ...next, updatedByUserId: ctx.userId };
            await tx.bookingReminderSettings.upsert({
                where: { organizationId: org },
                create: { organizationId: org, ...data },
                update: data,
            });
            if (freeCancelHours !== undefined) {
                const rulesBefore = await loadBookingRules(tx, org);
                const row = await tx.bookingRules.upsert({
                    where: { organizationId: org },
                    create: { organizationId: org, freeCancelHours },
                    update: { freeCancelHours },
                    select: BOOKING_RULES_SELECT,
                });
                await recordBusinessRulesInTx(
                    tx,
                    ctx,
                    rulesBefore,
                    bookingRulesOf(row),
                );
            }
            await recordReminderChanges(tx, ctx, before, next);
        });
        return this.read(ctx);
    }
}

/** Sent, and moved or cancelled in time by the member after a reminder. */
async function reminderStats(
    organizationId: string,
    notices: { bookingId: string | null; createdAt: Date }[],
): Promise<ReminderSettingsView["stats"]> {
    const first = new Map<string, Date>();
    for (const n of notices) {
        if (!n.bookingId) continue;
        const at = first.get(n.bookingId);
        if (!at || n.createdAt < at) first.set(n.bookingId, n.createdAt);
    }
    if (first.size === 0) return { sent: 0, moved: 0, cancelledInTime: 0 };
    const events = await prisma.bookingEvent.findMany({
        where: {
            organizationId,
            bookingId: { in: [...first.keys()] },
            actorUserId: null,
            type: {
                in: [BookingEventType.Rescheduled, BookingEventType.Cancelled],
            },
        },
        select: {
            bookingId: true,
            type: true,
            createdAt: true,
            booking: { select: { cancelledLate: true } },
        },
    });
    const moved = new Set<string>();
    const cancelled = new Set<string>();
    for (const e of events) {
        const at = first.get(e.bookingId);
        if (!at || e.createdAt < at) continue;
        if (e.type === BookingEventType.Rescheduled) moved.add(e.bookingId);
        else if (!e.booking.cancelledLate) cancelled.add(e.bookingId);
    }
    return {
        sent: notices.length,
        moved: moved.size,
        cancelledInTime: cancelled.size,
    };
}

/**
 * Each choice as it was and became, in the business's history, under the
 * booking rules' action (Activity's Booking rules page).
 */
async function recordReminderChanges(
    tx: Prisma.TransactionClient,
    ctx: OrganizationContext,
    before: ReminderSettings,
    after: ReminderSettings,
): Promise<void> {
    const changes = recordableChanges(
        (Object.keys(after) as (keyof ReminderSettings)[]).map((field) => ({
            field: `reminder.${field}`,
            before: before[field],
            after: after[field],
        })),
    );
    if (changes.length === 0) return;
    await tx.auditEvent.create({
        data: {
            action: AuditAction.BookingRulesUpdate,
            actorUserId: ctx.userId,
            organizationId: ctx.organizationId,
            targetType: "organization",
            targetId: ctx.organizationId,
            outcome: AuditOutcome.Success,
            metadata: auditMetadata(ctx.roleKey, {
                fields: changes.map((c) => c.field),
                changes: changes as unknown as Prisma.InputJsonArray,
            }),
        },
    });
}
