"use client";

import type { LookId, RenderedServicesList } from "@saroh/block-contract";

import { withElement } from "../element-theme";
import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import { useQrSource } from "../qr-source";
import { PhotoBrief } from "./no-photo";
import type { PublicService } from "./service-words";
import { focusRing, ServiceBook } from "./services-cards";

/**
 * The `photoCards` look (DEC-317, the gym boards' "Four ways to get
 * strong", "One club, three floors"): each service a tall card, its photo
 * filling it and its name set large over the photo's foot, a line about
 * it, and a link to book it. Four across on a desk, two on a tablet, one
 * on a phone.
 *
 * The photo is the section's own for that service (`photos`, by id); a
 * service with none draws its card on the surface, and in the owner's
 * preview the brief saying what to put there. Words over a photo sit on
 * the hero's own ground at 72% and more, which holds the hero's ink at
 * 4.5:1 over a white photo (as the hero does, `look-dress.ts`).
 */
export function ServicePhotoCards({
    content,
    services,
    label,
    bookHref,
    look,
    isOwnerPreview = false,
}: {
    content: RenderedServicesList;
    services: PublicService[];
    /** The merchant's link words; null keeps "Book". */
    label: string | null;
    bookHref?: string;
    look?: LookId;
    isOwnerPreview?: boolean;
}) {
    const source = useQrSource();
    const words = label ?? "Book";
    const photoOf = new Map(
        (content.photos ?? []).map((p) => [p.serviceId, p.image]),
    );
    return (
        <ul
            data-services-photo-cards=""
            className="mt-8 grid gap-4 sm:grid-cols-2 md:mt-12 lg:grid-cols-[repeat(auto-fit,minmax(0,1fr))]"
        >
            {services.map((service) => {
                const image = photoOf.get(service.id);
                return (
                    <li
                        key={service.id}
                        className={cn(
                            "bg-site-surface text-site-hero-fg relative isolate flex min-h-[280px] min-w-0 flex-col justify-end overflow-hidden sm:min-h-[400px] lg:min-h-[560px]",
                            look
                                ? "rounded-site-photo"
                                : "rounded-[calc(var(--site-radius)*1.4)]",
                        )}
                    >
                        {image ? (
                            <img
                                src={image.src}
                                alt={image.alt ?? ""}
                                width={image.width}
                                height={image.height}
                                {...withElement(
                                    "image",
                                    image,
                                    siteImage("below", {
                                        src: image.src,
                                        width: image.width,
                                        placeholder: image.placeholder,
                                        widths: image.widths,
                                        focus: image.focus,
                                        sizes: "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw",
                                    }),
                                )}
                                className="absolute inset-0 -z-20 h-full w-full object-cover"
                            />
                        ) : isOwnerPreview ? (
                            <PhotoBrief
                                brief={content.imageBrief}
                                className="absolute inset-0 -z-20 h-full pb-40"
                            />
                        ) : null}
                        <span
                            aria-hidden
                            className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,hsl(var(--site-hero-bg)/0.92),hsl(var(--site-hero-bg)/0.78)_45%,hsl(var(--site-hero-bg)/0)_75%)]"
                        />
                        <div className="grid gap-2 p-5 md:p-6">
                            <h3 className="font-site-heading text-[calc(2.25rem*var(--site-heading-scale))] leading-[0.95] [overflow-wrap:anywhere] lg:text-[calc(2.5rem*var(--site-heading-scale))]">
                                {service.name}
                            </h3>
                            {content.showDescriptions !== false &&
                            service.description ? (
                                <p className="line-clamp-3 text-[15px] leading-snug">
                                    {service.description}
                                </p>
                            ) : null}
                            <ServiceBook
                                bookHref={bookHref}
                                serviceId={service.id}
                                source={source}
                                ariaLabel={`${words}: ${service.name}`}
                                className="mt-2 text-[13px] font-bold uppercase tracking-[0.08em]"
                                linkClassName={cn(
                                    "mt-2 inline-flex min-h-11 items-center gap-2 justify-self-start text-[13px] font-bold uppercase tracking-[0.08em] underline-offset-4 hover:underline",
                                    focusRing,
                                )}
                            >
                                {words}
                                <span aria-hidden>→</span>
                            </ServiceBook>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
