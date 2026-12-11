import type { RenderedProjects } from "@saroh/block-contract";
import { isSafeHref } from "@saroh/block-contract";

import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import { SiteLink } from "../site-link";
import { PhotoBrief } from "./no-photo";

/**
 * The Projects block's `rhythm` look (template polish), as the studio
 * design lays out its work: an uneven gallery with a pattern, not masonry.
 *
 *   - the first project leads, full width at 2:1 (4:3 on a phone);
 *   - then an equal pair at 4:3 (still a pair on a phone);
 *   - then a narrow 3:4 portrait beside a wide 16:9 landscape, bottom
 *     aligned (one column on a phone);
 *   - then the pair and the offset again, as long as there is work.
 *
 * A group left with one project draws it full width at 16:9, so the
 * pattern never leaves a hole. Words sit over the photo on a bounded band
 * (`captionPlacement: over`, DEC-090: a fixed height, lines clipped) or
 * under it, the title at 26px on a desk (board FTT-Projects C, DEC-295). A
 * project with no photo shows the owner its brief (`PhotoBrief`), so the
 * rhythm holds while photographs are still to come; on a live site it
 * draws no frame, only its words (owner, 11 Dec). Drawn from
 * `--site-*` only (gate G2).
 */

type Project = RenderedProjects["items"][number];

function said(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}

/** One group of the pattern after the lead: a pair, then an offset. */
export interface RhythmGroup {
    kind: "pair" | "offset" | "single";
    items: Project[];
}

/** The lead, then pairs and offsets in turn; a lone last one is `single`. */
export function rhythmGroups(items: readonly Project[]): {
    lead: Project | null;
    groups: RhythmGroup[];
} {
    if (items.length === 0) return { lead: null, groups: [] };
    const [lead, ...rest] = items;
    const groups: RhythmGroup[] = [];
    for (let i = 0, turn = 0; i < rest.length; i += 2, turn++) {
        const two = rest.slice(i, i + 2);
        groups.push({
            kind:
                two.length === 1
                    ? "single"
                    : turn % 2 === 0
                      ? "pair"
                      : "offset",
            items: two,
        });
    }
    return { lead, groups };
}

const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

export function RhythmGallery({
    items,
    over,
}: {
    items: Project[];
    over: boolean;
}) {
    const { lead, groups } = rhythmGroups(items);
    if (!lead) return null;
    return (
        <div className="grid gap-[var(--site-grid-gap)]">
            <Tile
                item={lead}
                over={over}
                frame="aspect-[4/3] sm:aspect-[2/1]"
                band="h-[96px] md:h-[136px]"
                big
            />
            {groups.map((group, i) =>
                group.kind === "pair" ? (
                    <div
                        key={i}
                        className="grid grid-cols-2 gap-[var(--site-grid-gap)]"
                    >
                        {group.items.map((item, j) => (
                            <Tile
                                key={j}
                                item={item}
                                over={over}
                                frame="aspect-[4/3]"
                                band="h-[80px] md:h-[124px]"
                            />
                        ))}
                    </div>
                ) : group.kind === "offset" ? (
                    <div
                        key={i}
                        className="grid items-end gap-[var(--site-grid-gap)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.72fr)]"
                    >
                        <Tile
                            item={group.items[0]}
                            over={over}
                            frame="aspect-[3/4]"
                            band="h-[80px] md:h-[124px]"
                        />
                        <Tile
                            item={group.items[1]}
                            over={over}
                            frame="aspect-video"
                            band="h-[80px] md:h-[124px]"
                        />
                    </div>
                ) : (
                    <Tile
                        key={i}
                        item={group.items[0]}
                        over={over}
                        frame="aspect-video"
                        band="h-[80px] md:h-[124px]"
                    />
                ),
            )}
        </div>
    );
}

function Tile({
    item,
    over,
    frame,
    band,
    big = false,
}: {
    item: Project;
    over: boolean;
    /** The tile's shape. */
    frame: string;
    /** The band's fixed height, when the words sit over the photo. */
    band: string;
    big?: boolean;
}) {
    const src = said(item.image?.src);
    const title = said(item.title) ?? "";
    const caption = said(item.caption);
    const brief = said(item.imageBrief);
    const href = said(item.link);
    const link = href && isSafeHref(href) ? href : null;
    // No photo and no brief (a live site, DEC-172): no empty frame, the words
    // stand on their own where the photo would be.
    const empty = !src && !brief;
    const onPhoto = over && !empty;
    const photo = empty ? null : (
        <div
            className={cn(
                "bg-site-surface relative w-full overflow-hidden rounded-[var(--site-radius-photo,var(--site-radius))]",
                frame,
            )}
        >
            {src ? (
                <img
                    src={src}
                    alt={item.image?.alt ?? ""}
                    {...siteImage("below", {
                        src,
                        width: item.image?.width,
                        placeholder: item.image?.placeholder,
                        widths: item.image?.widths,
                        sizes: "(min-width: 768px) 50vw, 100vw",
                    })}
                    className="absolute inset-0 h-full w-full object-cover"
                />
            ) : brief ? (
                <PhotoBrief brief={brief} className="absolute inset-0 h-full" />
            ) : null}
            {onPhoto ? (
                <div
                    data-plate-band=""
                    className={cn(
                        "from-site-fg/80 via-site-fg/60 to-site-fg/0 text-site-bg absolute inset-x-0 bottom-0 flex flex-col justify-end overflow-hidden bg-gradient-to-t px-4 pb-3 md:px-7 md:pb-6",
                        band,
                    )}
                >
                    <h3
                        className={cn(
                            "font-site-heading line-clamp-2 font-semibold leading-[1.2]",
                            big
                                ? "text-[calc(1.1875rem*var(--site-heading-scale))] md:text-[calc(1.625rem*var(--site-heading-scale))]"
                                : "text-[calc(1rem*var(--site-heading-scale))] md:text-[calc(1.625rem*var(--site-heading-scale))]",
                        )}
                    >
                        {title}
                    </h3>
                    {caption ? (
                        <p
                            className={cn(
                                "truncate leading-snug",
                                big
                                    ? "text-[13.5px] md:text-[15px]"
                                    : "text-[12.5px] md:text-[15px]",
                            )}
                        >
                            {caption}
                        </p>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
    const words = onPhoto ? null : (
        <div className={cn("grid gap-1", !empty && "mt-3")}>
            <h3 className="font-site-heading text-site-fg text-[calc(1.25rem*var(--site-heading-scale))] font-semibold leading-tight [overflow-wrap:anywhere] md:text-[calc(1.5rem*var(--site-heading-scale))]">
                {title}
            </h3>
            {caption ? (
                <p className="text-site-muted text-[15px] leading-snug [overflow-wrap:anywhere]">
                    {caption}
                </p>
            ) : null}
        </div>
    );
    return (
        <article className="min-w-0">
            {link ? (
                <SiteLink
                    href={link}
                    rel={/^https?:\/\//i.test(link) ? "noopener" : undefined}
                    className={cn("block", focusRing)}
                >
                    {photo}
                    {words}
                </SiteLink>
            ) : (
                <>
                    {photo}
                    {words}
                </>
            )}
        </article>
    );
}
