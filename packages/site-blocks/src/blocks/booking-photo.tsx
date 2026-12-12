"use client";

import type { RenderedBooking } from "@saroh/block-contract";

import { timeWords } from "../lib/clock";
import { cn } from "../lib/utils";
import type { BookingLayoutProps } from "./booking-layout";
import {
    BookingLayoutState,
    BookingMeta,
    firstOpen,
    whenWords,
    wordOr,
} from "./booking-layout";
import { BeforeYouBook } from "./booking-next-open";
import { layoutButton, layoutH2, LayoutPhoto } from "./layout-kit";
import { OwnerPhotoNote } from "./no-photo";

/**
 * Book's `photo` layout (5 Dec board FTB-BookingBlock D): the merchant's
 * photo carries the block, with a panel over it that answers "when can I
 * come": the soonest open time, Book at it, and Other times. On a phone
 * the photo sits above the panel. With no photo the panel stands alone,
 * and only the owner's preview says a photo is missing.
 */
export function BookingPhoto({
    image,
    imageBrief,
    isOwnerPreview,
    ...props
}: BookingLayoutProps & {
    image: RenderedBooking["image"];
    imageBrief: string | null;
    isOwnerPreview?: boolean;
}) {
    const {
        look,
        title,
        description,
        beforeYouBook,
        state,
        bookUrl,
        words,
        service,
    } = props;
    const first = state.kind === "ready" ? firstOpen(state.days) : null;
    const when =
        first && state.kind === "ready"
            ? `${whenWords(first.day.date, state.days, state.fromToday)} at ${timeWords(first.slot.startAt, state.zone)}`
            : null;
    const book = first ? props.timeHref(first.day.date, first.slot) : undefined;
    const hasPhoto = !!image?.src;
    return (
        <section
            data-booking-photo=""
            className={cn(
                "text-site-fg relative w-full py-[var(--site-section-padding)]",
                hasPhoto && "min-[900px]:min-h-[640px] min-[900px]:py-0",
            )}
        >
            {hasPhoto ? (
                <div className="h-[300px] min-[900px]:absolute min-[900px]:inset-0 min-[900px]:h-auto">
                    <LayoutPhoto image={image} sizes="100vw" />
                </div>
            ) : (
                <OwnerPhotoNote
                    isOwnerPreview={isOwnerPreview}
                    what={imageBrief}
                    className="mx-5 mb-6 sm:mx-[var(--site-page-margin)]"
                />
            )}
            <div
                className={cn(
                    "bg-site-bg grid gap-5 px-5 pt-8 sm:px-[var(--site-page-margin)]",
                    hasPhoto &&
                        "min-[900px]:rounded-site-photo min-[900px]:absolute min-[900px]:bottom-10 min-[900px]:left-10 min-[900px]:w-[520px] min-[900px]:p-10",
                    !hasPhoto && "mx-auto max-w-2xl",
                )}
            >
                {title ? (
                    <h2 data-site-title="" className={layoutH2(look)}>
                        {title}
                    </h2>
                ) : null}
                <BookingMeta service={service} look={look} />
                {description ? (
                    <p className="text-site-body text-[17px] leading-relaxed">
                        {description}
                    </p>
                ) : null}
                {beforeYouBook ? <BeforeYouBook text={beforeYouBook} /> : null}
                <BookingLayoutState {...props} />
                {when ? (
                    <>
                        <p className="font-site-heading text-[28px] leading-tight">
                            {`${wordOr(words, "nextOpenLabel", "Next open")} `}
                            {when}
                        </p>
                        <p className="flex flex-wrap gap-3">
                            <a
                                href={book}
                                aria-disabled={book ? undefined : true}
                                className={layoutButton(
                                    look,
                                    "fill",
                                    cn(!book && "pointer-events-none"),
                                )}
                            >
                                {`${wordOr(words, "bookLabel", "Book")} `}
                                {when}
                            </a>
                            {bookUrl ? (
                                <a
                                    href={bookUrl}
                                    className={layoutButton(look, "outline")}
                                >
                                    {wordOr(
                                        words,
                                        "allTimesLabel",
                                        "Other times",
                                    )}
                                </a>
                            ) : null}
                        </p>
                    </>
                ) : null}
            </div>
        </section>
    );
}
