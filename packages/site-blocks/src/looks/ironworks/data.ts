"use client";

import type {
    RenderedGallery,
    RenderedServicesList,
} from "@saroh/block-contract";

import type { PublicToday, PublicTodayItem } from "../../blocks/on-today";
import { isPublicToday } from "../../blocks/on-today";
import type { PublicService } from "../../blocks/service-words";
import { isPublicService } from "../../blocks/service-words";
import { useLiveRead } from "../../live/use-live-read";
import { clock12 } from "../kit";
import { photoOf } from "./parts";

/** What a section shows while its live read settles. */
export type Read<T> =
    | { status: "ready"; data: T }
    | { status: "loading" }
    | { status: "failed" }
    /** No site here (the editor without one): the section says what shows. */
    | { status: "none" };

function parseServices(body: unknown): PublicService[] | undefined {
    return Array.isArray(body) && body.every(isPublicService)
        ? body
        : undefined;
}

/** The classes a section names, given (a render) or read from the site. */
export function useServices({
    ids,
    given,
    siteId,
    apiUrl,
}: {
    ids: readonly string[];
    given?: PublicService[];
    siteId?: string | null;
    apiUrl: string;
}): Read<PublicService[]> {
    const url =
        !given && typeof siteId === "string" && ids.length > 0
            ? `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/services?ids=${encodeURIComponent(ids.join(","))}`
            : null;
    const read = useLiveRead(url, parseServices);
    if (given) return { status: "ready", data: pick(given, ids) };
    if (ids.length === 0 || siteId === null)
        return { status: "ready", data: [] };
    if (siteId === undefined) return { status: "none" };
    if (read.data) return { status: "ready", data: pick(read.data, ids) };
    return read.status === "failed"
        ? { status: "failed" }
        : { status: "loading" };
}

/**
 * A classes section's cards: the classes it names, and each one's photo
 * by its class. One read for every look that draws its own cards.
 */
export function useClassCards({
    content,
    services,
    ...site
}: {
    content: RenderedServicesList;
    services?: PublicService[];
    siteId?: string | null;
    apiUrl: string;
}) {
    const read = useServices({
        ids: content.serviceIds,
        given: services,
        ...site,
    });
    const photos = new Map(
        (content.photos ?? []).map((p) => [p.serviceId, photoOf(p.image)]),
    );
    return { read, photos };
}

/** A gallery's photos that have a picture, each with its caption. */
export function galleryPhotos(content: RenderedGallery) {
    return content.images.flatMap((img) => {
        const p = photoOf(img);
        return p ? [{ ...p, caption: img.caption ?? null }] : [];
    });
}

/** The named classes in the section's order; all of them when none are. */
function pick(all: PublicService[], ids: readonly string[]): PublicService[] {
    if (ids.length === 0) return all;
    return ids.flatMap((id) => all.find((s) => s.id === id) ?? []);
}

function parseToday(body: unknown): PublicToday | undefined {
    return isPublicToday(body) ? body : undefined;
}

/** The next class still to come today, given or read (G18's read). */
export function useNextClass({
    given,
    siteId,
    apiUrl,
    now,
}: {
    given?: PublicToday;
    siteId?: string | null;
    apiUrl: string;
    now?: Date;
}): PublicTodayItem | null {
    const url =
        !given && typeof siteId === "string"
            ? `${apiUrl}/public/sites/${encodeURIComponent(siteId)}/today`
            : null;
    const read = useLiveRead(url, parseToday);
    return nextClassOf(given ?? read.data, now);
}

/** The first class still to come today that has a place; null for none. */
export function nextClassOf(
    today: PublicToday | undefined,
    now: Date = new Date(),
): PublicTodayItem | null {
    if (!today) return null;
    const at = now.toISOString();
    return (
        today.items
            .filter(
                (i) =>
                    i.kind === "class" && i.startAt > at && i.placesLeft !== 0,
            )
            .sort((a, b) => a.startAt.localeCompare(b.startAt))[0] ?? null
    );
}

/** "06:30" as the board sets it: "6:30" and "am". */
export function clockParts(time: string): { t: string; ap: string } {
    const [t = "", ap = ""] = clock12(time).split(" ");
    return { t, ap };
}

/** "6:30 am". */
export const clockWords = clock12;

/** "4 places left", "1 place left", "Full". */
export function placesWords(left: number): string {
    if (left <= 0) return "Full";
    return `${left} ${left === 1 ? "place" : "places"} left`;
}
