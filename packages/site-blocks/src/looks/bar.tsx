"use client";

import type { GymLookId } from "@saroh/block-contract";
import Link from "next/link";

import { DEFAULT_API_URL } from "../api-url";
import type { PublicToday } from "../blocks/on-today";
import { todayHref } from "../blocks/on-today";
import { useNextClass } from "./ironworks/data";
import { cx, LOOK_KITS } from "./kit";

/** The band's own classes: the look's root and its bar (`.iw.iw-bar`). */
export function lookBarClass(dress: GymLookId): string {
    const kit = LOOK_KITS[dress];
    return kit ? cx(kit, "iw iw-bar") : "";
}

/**
 * A gym look's bar at the foot of a phone (DEC-317), as every board draws
 * it: the next class still to book today (the day's own read, as the
 * opening says it) beside Book, which opens that class. No class left
 * today: the site's main action alone, full width. `StickyActions`
 * decides when it stands and draws the fixed band it sits in; each look
 * styles `.<p>-bar` in its own sheet and says its own words.
 */
export function LookBar({
    dress,
    action,
    live,
    today,
    now,
}: {
    dress: GymLookId;
    /** The site's main action, in the merchant's words. */
    action: { label: string; href: string };
    /** The live site, to read today's classes; none (a preview): no line. */
    live?: { siteId: string; apiUrl?: string } | null;
    /** A render's day, given. */
    today?: PublicToday;
    now?: Date;
}) {
    const kit = LOOK_KITS[dress];
    const next = useNextClass({
        given: today,
        siteId: live?.siteId,
        apiUrl: live?.apiUrl ?? DEFAULT_API_URL,
        now,
    });
    if (!kit) return null;
    const { words } = kit;
    return (
        <>
            {next ? (
                <div className={cx(kit, "iw-bar-next")}>
                    <span className="lb">
                        {words.barLabelAt?.(next.time) ?? words.barLabel}
                    </span>
                    <p>
                        {words.barLine(
                            next.serviceName,
                            next.time,
                            next.placesLeft,
                        )}
                    </p>
                </div>
            ) : null}
            <Link
                href={next ? todayHref(action.href, next) : action.href}
                className={cx(kit, "iw-btn iw-bv")}
            >
                {next ? words.barAction : action.label}
            </Link>
        </>
    );
}
