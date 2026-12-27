import type { Prisma } from "@saroh/database";

/*
 * Where a person stands with the business at the door (DEC-313): a live
 * membership, a class pack with classes left, a paused membership, one that
 * has ended, or none ever. A cancelled membership, or packs all used or run
 * out, is "ended"; never having had either is "none" (not a member). Paused
 * is told as paused; who gets in is the business's ended-membership rule for
 * both ({@link notCovered}).
 */

export type Standing =
    | {
          kind: "MEMBERSHIP";
          name: string;
          renewsOn: string;
          daysLeft: number;
      }
    | { kind: "PACK"; name: string; left: number }
    | {
          kind: "PAUSED";
          name: string;
          /** The day it resumes by itself; null until someone resumes it. */
          until: string | null;
      }
    | { kind: "ENDED"; name: string; endedOn: string }
    | { kind: "NONE" };

/** Had a plan or pack, and has none running now: ended, or paused. */
export function notCovered(
    s: Standing | null | undefined,
): s is Extract<Standing, { kind: "ENDED" | "PAUSED" }> {
    return s?.kind === "ENDED" || s?.kind === "PAUSED";
}

type Db = Pick<
    Prisma.TransactionClient,
    "customerSubscription" | "packPurchase"
>;

const DAY_MS = 86_400_000;

/** Every contact's standing at `now`, in one read each for memberships and packs. */
export async function standingsOf(
    db: Db,
    organizationId: string,
    contactIds: readonly string[],
    now: Date,
): Promise<Map<string, Standing>> {
    const ids = [...new Set(contactIds)];
    const out = new Map<string, Standing>();
    if (ids.length === 0) return out;
    const [subs, packs] = await Promise.all([
        db.customerSubscription.findMany({
            where: { organizationId, contactId: { in: ids } },
            select: {
                contactId: true,
                status: true,
                currentPeriodEnd: true,
                cancelledAt: true,
                pausedUntil: true,
                plan: { select: { name: true } },
            },
            orderBy: { currentPeriodEnd: "desc" },
        }),
        db.packPurchase.findMany({
            where: { organizationId, contactId: { in: ids } },
            select: {
                contactId: true,
                credits: true,
                expiresAt: true,
                pack: { select: { name: true } },
                _count: {
                    select: { redemptions: { where: { reversedAt: null } } },
                },
            },
            orderBy: { expiresAt: "asc" },
        }),
    ]);
    for (const id of ids) {
        out.set(
            id,
            standingFrom(
                subs.filter((s) => s.contactId === id),
                packs.filter((p) => p.contactId === id),
                now,
            ),
        );
    }
    return out;
}

interface SubRow {
    status: string;
    currentPeriodEnd: Date;
    cancelledAt: Date | null;
    pausedUntil: Date | null;
    plan: { name: string };
}
interface PackRow {
    credits: number;
    expiresAt: Date;
    pack: { name: string };
    _count: { redemptions: number };
}

/** The rule, without the database (`standing.spec.ts`). */
export function standingFrom(
    subs: readonly SubRow[],
    packs: readonly PackRow[],
    now: Date,
): Standing {
    const live = subs.find((s) => s.status === "ACTIVE");
    if (live) {
        return {
            kind: "MEMBERSHIP",
            name: live.plan.name,
            renewsOn: live.currentPeriodEnd.toISOString(),
            daysLeft: Math.max(
                0,
                Math.ceil(
                    (live.currentPeriodEnd.getTime() - now.getTime()) / DAY_MS,
                ),
            ),
        };
    }
    const pack = packs.find(
        (p) => p.expiresAt > now && p.credits - p._count.redemptions > 0,
    );
    if (pack) {
        return {
            kind: "PACK",
            name: pack.pack.name,
            left: pack.credits - pack._count.redemptions,
        };
    }
    const paused = subs.find((s) => s.status === "PAUSED");
    if (paused) {
        const until = paused.pausedUntil ?? null;
        return {
            kind: "PAUSED",
            name: paused.plan.name,
            until: until && until > now ? until.toISOString() : null,
        };
    }
    const ends: { name: string; at: Date }[] = [
        ...subs.map((s) => ({
            name: s.plan.name,
            at: s.cancelledAt ?? s.currentPeriodEnd,
        })),
        ...packs.map((p) => ({
            name: p.pack.name,
            at: p.expiresAt < now ? p.expiresAt : now,
        })),
    ];
    if (ends.length === 0) return { kind: "NONE" };
    const last = ends.reduce((a, b) => (b.at > a.at ? b : a));
    return { kind: "ENDED", name: last.name, endedOn: last.at.toISOString() };
}
