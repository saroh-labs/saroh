import type { LookId, RenderedGallery } from "@saroh/block-contract";

import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import { layoutH2, said } from "./layout-kit";

/**
 * The gallery's `feature` layout (U4, board FTT-Gallery E, the editorial
 * take): one large photo with two beside it, stacked, on a desk; on a phone
 * the three run one under another, the large one first. Any photo after the
 * third goes in an even row under them, so none the owner added is lost.
 * Its own arrangement under every look, as the lookbook is; the look only
 * sets its corners. A gallery with no photo yet draws nothing.
 */
type Image = RenderedGallery["images"][number];

export function GalleryFeature({
    content,
    look,
}: {
    content: RenderedGallery;
    look?: LookId;
}) {
    const images = Array.isArray(content.images)
        ? content.images.filter((img) => Boolean(img.src.trim()))
        : [];
    if (images.length === 0) return null;
    const [lead, ...others] = images;
    const beside = others.slice(0, 2);
    const rest = others.slice(2);
    const corner = look ? "rounded-site-photo" : "rounded-[var(--site-radius)]";
    const title = said(content.title);
    const intro = said(content.intro);
    const photo = (img: Image, sizes: string, className: string) => (
        <img
            src={img.src}
            alt={img.alt ?? ""}
            width={img.width}
            height={img.height}
            {...siteImage("below", {
                src: img.src,
                width: img.width,
                placeholder: img.placeholder,
                widths: img.widths,
                sizes,
            })}
            className={cn(
                "bg-site-surface w-full object-cover",
                corner,
                className,
            )}
        />
    );
    return (
        <section
            data-gallery-layout="feature"
            className="mx-auto w-full max-w-screen-xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]"
        >
            {title || intro ? (
                <div className="mb-8 grid max-w-[60ch] gap-3">
                    {title ? (
                        <h2 data-site-title="" className={layoutH2(look)}>
                            {title}
                        </h2>
                    ) : null}
                    {intro ? (
                        <p className="text-site-body text-[17px] leading-relaxed">
                            {intro}
                        </p>
                    ) : null}
                </div>
            ) : null}
            <div
                className={cn(
                    "grid gap-[var(--site-grid-gap)]",
                    beside.length > 0 &&
                        "md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]",
                )}
            >
                {photo(
                    lead,
                    "(min-width: 768px) 58vw, 100vw",
                    beside.length > 0
                        ? "aspect-[4/5] md:aspect-auto md:h-full md:min-h-[480px]"
                        : "aspect-[16/9]",
                )}
                {beside.length > 0 ? (
                    <div className="grid gap-[var(--site-grid-gap)] md:grid-rows-2">
                        {beside.map((img, i) => (
                            <div key={i} className="min-h-0">
                                {photo(
                                    img,
                                    "(min-width: 768px) 42vw, 100vw",
                                    "aspect-[4/3] md:aspect-auto md:h-full md:min-h-[220px]",
                                )}
                            </div>
                        ))}
                    </div>
                ) : null}
            </div>
            {rest.length > 0 ? (
                <div className="mt-[var(--site-grid-gap)] grid grid-cols-2 gap-[var(--site-grid-gap)] lg:grid-cols-3">
                    {rest.map((img, i) => (
                        <div key={i} className="min-w-0">
                            {photo(
                                img,
                                "(min-width: 1024px) 33vw, 50vw",
                                "aspect-square",
                            )}
                        </div>
                    ))}
                </div>
            ) : null}
        </section>
    );
}
