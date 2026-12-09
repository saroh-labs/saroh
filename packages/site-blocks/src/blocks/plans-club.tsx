import type { LookId, RenderedPlans } from "@saroh/block-contract";

import type { PublicPlan } from "../lib/plans-read";
import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";

/**
 * The `club` layout (5 Dec boards, Plans D "Club feature"): one plan
 * featured beside the block's photo, its name and price set large and its
 * button; every other plan on sale as a line under it, with its own
 * button. The featured plan is the one marked most chosen when the block
 * highlights one, else the first. With no photo the words take the width.
 * On a phone the photo sits over the words.
 *
 * Every plan keeps its button: the caller draws each one (`action`), as
 * Compare's are drawn, so Join, Ask about joining and the canvas's inert
 * words are the same here as in every other layout.
 */

/** The plan the layout features: the most chosen one highlighted, else the first. */
export function featuredPlan(
    plans: readonly PublicPlan[],
    highlight: boolean,
): PublicPlan | undefined {
    return (
        (highlight ? plans.find((p) => p.mostChosen) : undefined) ?? plans[0]
    );
}

export function PlansClub({
    content,
    title,
    intro,
    plans,
    highlight,
    showDescriptions,
    eyebrow,
    badge,
    price,
    action,
    children,
    look,
}: {
    content: RenderedPlans;
    /** The site's look, for the section heading; absent, Classic. */
    look?: LookId;
    title: string;
    intro: string | null;
    plans: PublicPlan[];
    highlight: boolean;
    showDescriptions: boolean;
    eyebrow: (plan: PublicPlan) => string | null;
    /** The badge's words over the featured plan; null for none. */
    badge: string | null;
    /** The price words, with the GST line under them; null for none. */
    price: (plan: PublicPlan) => React.ReactNode;
    action: (plan: PublicPlan, featured: boolean) => React.ReactNode;
    /** Notes and the join sheets, drawn inside the section. */
    children?: React.ReactNode;
}) {
    const lead = featuredPlan(plans, highlight);
    if (!lead) return null;
    const rest = plans.filter((p) => p !== lead);
    const image = content.image?.src.trim() ? content.image : null;
    const leadDescription = showDescriptions ? lead.description?.trim() : null;
    const leadPrice = price(lead);
    const leadNote = content.leadNote?.trim();
    return (
        <section
            data-plans-club=""
            className={cn(
                "text-site-fg w-full",
                // The board's club runs edge to edge beside its photo; with
                // none, the words keep the page's width.
                !image &&
                    "mx-auto max-w-screen-xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]",
            )}
        >
            {/* The board draws no title row: the club's name leads. The
                section's own title still names it for a screen reader. */}
            <h2 data-site-title="" className="sr-only">
                {title}
            </h2>
            <div
                className={cn(
                    "bg-site-surface grid",
                    image
                        ? "md:min-h-[720px] md:grid-cols-2"
                        : "overflow-hidden rounded-[calc(var(--site-radius)*1.4)]",
                )}
            >
                {image ? (
                    <img
                        src={image.src}
                        alt={image.alt ?? ""}
                        width={image.width}
                        height={image.height}
                        {...siteImage("below", {
                            src: image.src,
                            width: image.width,
                            placeholder: image.placeholder,
                            widths: image.widths,
                            sizes: "(min-width: 768px) 50vw, 100vw",
                            focus: image.focus,
                        })}
                        className="aspect-[4/3] size-full object-cover md:aspect-auto"
                    />
                ) : null}
                <div
                    className={cn(
                        "grid content-center gap-5",
                        image
                            ? "px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)] lg:px-20 lg:py-24"
                            : "p-6 sm:p-10 lg:p-16",
                    )}
                >
                    {intro ? (
                        <p className="text-site-body max-w-[60ch] text-[15px] leading-relaxed">
                            {intro}
                        </p>
                    ) : null}
                    {children}
                    <p className="flex flex-wrap items-center gap-2 empty:hidden">
                        {eyebrow(lead) ? (
                            <span className="text-site-muted text-[14px] font-medium">
                                {eyebrow(lead)}
                            </span>
                        ) : null}
                        {badge ? (
                            <span className="bg-site-accent text-site-accent-fg rounded-full px-2 py-0.5 text-[12px] font-bold">
                                {badge}
                            </span>
                        ) : null}
                    </p>
                    <h3 className="font-site-heading text-[calc(clamp(2.5rem,3vw_+_1.5rem,4rem)*var(--site-heading-scale))] font-semibold leading-none tracking-[-0.02em]">
                        {lead.name}
                    </h3>
                    {leadDescription ? (
                        <p className="text-site-body max-w-[440px] text-[19px] leading-relaxed">
                            {leadDescription}
                        </p>
                    ) : null}
                    {leadPrice ? (
                        <p className="font-site-heading mt-2 text-[calc(2.25rem*var(--site-heading-scale))] font-semibold tabular-nums leading-tight">
                            {leadPrice}
                        </p>
                    ) : null}
                    <div className="mt-1 max-w-[20rem]">
                        {action(lead, true)}
                    </div>
                    {leadNote ? (
                        <p
                            data-plans-lead-note=""
                            className="text-site-muted -mt-1 text-[14px]"
                        >
                            {leadNote}
                        </p>
                    ) : null}
                    {rest.length > 0 ? (
                        <ul className="border-site-border mt-5 grid gap-4 border-t pt-5">
                            {rest.map((plan) => {
                                const words = showDescriptions
                                    ? plan.description?.trim()
                                    : null;
                                const amount = price(plan);
                                return (
                                    <li
                                        key={plan.id}
                                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2"
                                    >
                                        <div className="min-w-0 text-[15px] leading-relaxed">
                                            <p className="font-semibold">
                                                {plan.name}
                                            </p>
                                            {amount ? (
                                                <div className="tabular-nums">
                                                    {amount}
                                                </div>
                                            ) : null}
                                            {words ? (
                                                <p className="text-site-body">
                                                    {words}
                                                </p>
                                            ) : null}
                                        </div>
                                        <div>{action(plan, false)}</div>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : null}
                </div>
            </div>
        </section>
    );
}
