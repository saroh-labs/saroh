import { Injectable } from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";

/**
 * Notices the signed-in person closed (DEC-290), kept on their user row so a
 * close follows them to every device and business. Only the card-expiry
 * banner today: `card-expiring:<mandate id>:<renewal day>`, so a new card or
 * a new renewal date is a new key and the banner shows again.
 *
 * Only ever the session's own user (`ctx.userId`): there is no id to pass.
 */
export const NOTICE_KEY =
    /^card-expiring:[A-Za-z0-9_-]{1,64}:\d{4}-\d{2}-\d{2}$/;

/** Older closes are dropped on the next write: their renewal has long passed. */
const KEEP_MS = 92 * 24 * 60 * 60 * 1000;
/** A ceiling, so a person can't grow their own row without end. */
const MAX_KEYS = 20;

export interface NoticesClosedView {
    /** Keys this person closed, newest first. */
    closed: string[];
}

type Closed = Record<string, string>;

function mapOf(raw: unknown): Closed {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(
        Object.entries(raw).filter(
            (e): e is [string, string] => typeof e[1] === "string",
        ),
    );
}

function viewOf(map: Closed): NoticesClosedView {
    return {
        closed: Object.entries(map)
            .sort((a, b) => b[1].localeCompare(a[1]))
            .map(([k]) => k),
    };
}

@Injectable()
export class NoticesClosedService {
    async read(ctx: OrganizationContext): Promise<NoticesClosedView> {
        const user = await prisma.user.findUnique({
            where: { id: ctx.userId },
            select: { noticesClosed: true },
        });
        return viewOf(mapOf(user?.noticesClosed));
    }

    /** Keep `key` as closed now; drop closes past ~3 months. The DTO checked the key. */
    async close(
        ctx: OrganizationContext,
        key: string,
        now: Date = new Date(),
    ): Promise<NoticesClosedView> {
        return prisma.$transaction(async (tx) => {
            const user = await tx.user.findUniqueOrThrow({
                where: { id: ctx.userId },
                select: { noticesClosed: true },
            });
            const since = now.getTime() - KEEP_MS;
            const kept = Object.entries({
                ...mapOf(user.noticesClosed),
                [key]: now.toISOString(),
            })
                .filter(([, at]) => Date.parse(at) >= since)
                .sort((a, b) => b[1].localeCompare(a[1]))
                .slice(0, MAX_KEYS);
            const map = Object.fromEntries(kept);
            await tx.user.update({
                where: { id: ctx.userId },
                data: { noticesClosed: map },
            });
            return viewOf(map);
        });
    }
}
