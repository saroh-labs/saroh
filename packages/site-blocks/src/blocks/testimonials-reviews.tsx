import type { LookId, RenderedTestimonials } from "@saroh/block-contract";

import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import { LAYOUT_SECTION, layoutH2, said } from "./layout-kit";
import { ReviewStars } from "./review-stars";

/**
 * What customers say, `reviews` layout (5 Dec board FTB-Proof D): reviews
 * customers wrote, with the average and how many beside them. The average
 * and the count are counted by the API's live read over the products the
 * picked reviews are of (`reviewSummary`, U3), never typed.
 *
 * With no published review there is no summary: a customer's page leaves
 * the section out, and the owner's preview says why.
 *
 * The read also brings how many reviews sit at each star (drawn as bars),
 * and each copied review's date, product and the merchant's reply; a
 * hand-written quote, or an older API, has none and draws without them.
 */

/** A review's date as the board writes it: "2 Dec". */
function reviewDate(iso: string): string | null {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
    }).format(d);
}
export function TestimonialsReviews({
    content,
    look,
    isOwnerPreview,
}: {
    content: RenderedTestimonials;
    look?: LookId;
    isOwnerPreview?: boolean;
}) {
    const summary = content.reviewSummary;
    const heading = said(content.heading) ? (
        <h2 data-site-title="" className={layoutH2(look)}>
            <EditableText field="heading">{content.heading ?? ""}</EditableText>
        </h2>
    ) : null;
    if (!summary || summary.count < 1) {
        if (!isOwnerPreview) return null;
        return (
            <section className={cn(LAYOUT_SECTION, "text-site-fg grid gap-6")}>
                {heading}
                <p
                    data-reviews-empty=""
                    className="border-site-border text-site-body rounded-[calc(var(--site-radius)*1.4)] border border-dashed p-5 text-[15px] leading-relaxed"
                >
                    Only you see this. No published reviews yet for what these
                    are about, so this section is left off your site until one
                    is.
                </p>
            </section>
        );
    }
    const average = Math.round(summary.average * 10) / 10;
    // The merchant's words (owner, 10 Dec); absent, today's.
    const bought = said(content.boughtLabel) ?? "bought";
    const replyWord = said(content.replyLabel) ?? "Reply:";
    return (
        <section
            data-testimonials-reviews=""
            className={cn(
                LAYOUT_SECTION,
                "text-site-fg grid gap-10 min-[1000px]:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] min-[1000px]:items-start min-[1000px]:gap-20",
            )}
        >
            <div className="grid content-start gap-5">
                {heading}
                <p className="flex items-center gap-4">
                    <span
                        data-reviews-average=""
                        className="font-site-heading text-[56px] tabular-nums leading-none min-[1000px]:text-[72px]"
                    >
                        {average.toFixed(1)}
                    </span>
                    <span className="grid gap-1.5">
                        <ReviewStars rating={Math.round(summary.average)} />
                        <span className="text-site-muted text-[15px]">
                            from {summary.count}{" "}
                            {summary.count === 1 ? "review" : "reviews"}
                        </span>
                    </span>
                </p>
                {summary.byStar ? (
                    <StarBars
                        byStar={summary.byStar}
                        label={said(content.starsLabel)}
                    />
                ) : null}
                <p className="text-site-muted text-[14px]">
                    {/* Fixed: it states the platform's rule (owner, 5 Dec). */}
                    Only customers who bought can review.
                </p>
            </div>
            <ul className="grid">
                {content.items.map((item, i) => {
                    const date = item.reviewedAt
                        ? reviewDate(item.reviewedAt)
                        : null;
                    const product = said(item.productName);
                    const reply = said(item.reply);
                    return (
                        <li
                            key={i}
                            className="border-site-border border-t py-7"
                        >
                            <figure className="grid gap-3">
                                {item.rating || date ? (
                                    <p className="flex items-center justify-between gap-4">
                                        <ReviewStars rating={item.rating} />
                                        {date ? (
                                            <time
                                                dateTime={item.reviewedAt}
                                                className="text-site-muted ml-auto text-[14px] tabular-nums"
                                            >
                                                {date}
                                            </time>
                                        ) : null}
                                    </p>
                                ) : null}
                                <blockquote className="text-site-fg whitespace-pre-line text-[18px] leading-relaxed [overflow-wrap:anywhere]">
                                    {item.quote}
                                </blockquote>
                                <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[15px]">
                                    <span>
                                        <b className="font-semibold">
                                            {item.name}
                                        </b>
                                        {product ? (
                                            <span className="text-site-muted">
                                                {" "}
                                                {bought}
                                            </span>
                                        ) : said(item.role) ? (
                                            <span className="text-site-muted">
                                                {" "}
                                                · {item.role}
                                            </span>
                                        ) : null}
                                    </span>
                                    {product ? (
                                        <span
                                            data-review-product=""
                                            className="text-site-fg text-[14px] font-semibold"
                                        >
                                            {product}
                                        </span>
                                    ) : null}
                                </figcaption>
                                {reply ? (
                                    <p
                                        data-review-reply=""
                                        className="border-site-border text-site-body ml-4 whitespace-pre-line border-l-2 py-1 pl-4 text-[15px] leading-relaxed"
                                    >
                                        <b className="text-site-fg font-semibold">
                                            {replyWord}
                                        </b>{" "}
                                        {reply}
                                    </p>
                                ) : null}
                            </figure>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

/**
 * How many reviews sit at each star, five down to one, as bars against the
 * most-given star: a picture of the spread, with the counts beside it.
 */
function StarBars({
    byStar,
    label,
}: {
    byStar: number[];
    /** The merchant's "{n} stars"; null, "1 star" and "N stars". */
    label: string | null;
}) {
    const most = Math.max(1, ...byStar);
    return (
        <ul data-review-bars="" className="grid max-w-sm gap-2.5">
            {[5, 4, 3, 2, 1].map((star) => {
                const n = byStar[star - 1] ?? 0;
                return (
                    <li
                        key={star}
                        className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-[15px]"
                    >
                        <span className="text-site-body">
                            {label
                                ? label.split("{n}").join(String(star))
                                : `${star} ${star === 1 ? "star" : "stars"}`}
                        </span>
                        <span
                            aria-hidden="true"
                            className="bg-site-border h-1.5 overflow-hidden rounded-full"
                        >
                            <span
                                className="bg-site-accent block h-full rounded-full"
                                style={{ width: `${(n / most) * 100}%` }}
                            />
                        </span>
                        <span className="text-site-muted text-right tabular-nums">
                            {n}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}
