import type { FeatureIcon, RenderedFeatures } from "@saroh/block-contract";
import { FEATURE_ICONS, resolveVariant } from "@saroh/block-contract";

import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import type { LookProps } from "../look-context";
import { CtaButton } from "./cta";
import { FeatureIconMark } from "./feature-icon";
import { FeaturesBand } from "./features-band";
import { LAYOUT_SECTION, layoutH2 } from "./layout-kit";

/**
 * `features` v1 — a heading over a set of short, titled points (#255).
 *
 * Three looks, drawing the same content. `grid` puts the points side by side
 * and reads as a summary; `list` stacks them so each has room to explain
 * itself; `steps` stacks them numbered 01, 02, 03 beside each title, for a
 * way of working done in order (the dietician template's "How I work"). The
 * numbers come from the position, so reordering renumbers, and the list is an
 * `<ol>` so a screen reader counts them too.
 * Which one is a merchant's choice, not a consequence of what they typed — the
 * mistake `hero` made, where the layout turned on whether an image happened to
 * be present.
 *
 * Template polish adds a `facts` look (a row of figures, value over label), a
 * figure per point (`value`, a rate or a span, the merchant's own words), two
 * columns for the list looks and a muted note under the points. Each is
 * absent by default, so a section without them draws exactly as before.
 * Round 2 adds `introStyle: "display"`, the intro as a large line.
 *
 * The 5 Dec boards (U4) add a line icon beside a point (`icon`) in Grid and
 * List, and one button under the points (`button`) in Steps and Band. Each
 * is drawn only where set: a point with no icon, and a section with no
 * button, draw exactly as before.
 *
 * Everything is drawn from the `--site-*` layer. Merchant sites must never
 * inherit Saroh's brand, and gate G2 fails the build if this file reaches for
 * one of Saroh's tokens.
 */
export default function FeaturesSection({
    content,
    look,
}: LookProps & {
    content: RenderedFeatures;
}) {
    const variant = resolveVariant("features", content);
    if (variant === "facts") return <FactsRow content={content} look={look} />;
    if (variant === "band") return <FeaturesBand content={content} />;
    const isSteps = variant === "steps";
    const isList = variant === "list";
    // Two columns (template polish): the list and steps looks only.
    const twoColumns = (isList || isSteps) && content.columns === 2;
    const note = said(content.note);
    // Icons on Grid and List; a button under Steps (and Band's own).
    const icons = !isSteps;
    const count = content.items.length;
    // The list's heading sits beside its points at a desk (board B).
    const beside = isList && !twoColumns && Boolean(content.heading);
    const List = isSteps ? "ol" : "ul";

    const points = (
        <List
            className={cn(
                "grid",
                isList
                    ? twoColumns
                        ? "sm:grid-cols-2 sm:gap-x-10"
                        : undefined
                    : isSteps
                      ? cn(
                            "gap-y-0 sm:gap-x-8 sm:gap-y-10",
                            twoColumns
                                ? "sm:grid-cols-2"
                                : cn(
                                      "sm:grid-cols-2",
                                      count === 3
                                          ? "lg:grid-cols-3"
                                          : count >= 4 && "lg:grid-cols-4",
                                  ),
                        )
                      : // Four across when there are four (board A);
                        // five or more wrap as threes, never squeezed.
                        cn(
                            "gap-10 sm:grid-cols-2",
                            count === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3",
                        ),
                !beside &&
                    (Boolean(content.heading) || Boolean(content.intro)) &&
                    "mt-14",
            )}
        >
            {content.items.map((item, i) => {
                const icon = icons ? iconOf(item.icon) : undefined;
                const value = said(item.value);
                if (isSteps) {
                    return (
                        <li
                            key={i}
                            className="border-site-border sm:border-site-fg grid grid-cols-[52px_minmax(0,1fr)] gap-x-3 border-t py-5 sm:block sm:pb-0 sm:pt-7"
                        >
                            <span
                                aria-hidden="true"
                                className="font-site-heading text-site-accent-text row-span-3 text-[32px] font-normal tabular-nums leading-none sm:text-[56px]"
                            >
                                {String(i + 1).padStart(2, "0")}
                            </span>
                            <h3 className="font-site-body text-site-fg text-[18px] font-semibold sm:mt-6 sm:text-[19px]">
                                {item.title}
                            </h3>
                            {value ? (
                                <p className="font-site-heading text-site-fg mt-1.5 text-[calc(1.4375rem*var(--site-heading-scale))] font-medium leading-tight [overflow-wrap:anywhere]">
                                    {value}
                                </p>
                            ) : null}
                            {item.body ? (
                                <p className="text-site-muted mt-1 leading-relaxed sm:mt-2">
                                    {item.body}
                                </p>
                            ) : null}
                        </li>
                    );
                }
                if (isList) {
                    return (
                        <li
                            key={i}
                            className={cn(
                                "border-site-border border-t py-7",
                                icon &&
                                    "grid grid-cols-[40px_minmax(0,1fr)] gap-x-4 sm:grid-cols-[56px_minmax(0,1fr)] sm:gap-x-5",
                            )}
                        >
                            {icon ? (
                                <FeatureIconMark
                                    name={icon}
                                    size={26}
                                    className="text-site-fg row-span-3 mt-0.5"
                                />
                            ) : null}
                            <h3 className="font-site-heading text-site-fg text-[calc(1.625rem*var(--site-heading-scale))] font-semibold leading-tight [overflow-wrap:anywhere]">
                                {item.title}
                            </h3>
                            {value ? (
                                <p className="font-site-heading text-site-fg mt-1.5 text-[calc(1.4375rem*var(--site-heading-scale))] font-medium leading-tight [overflow-wrap:anywhere]">
                                    {value}
                                </p>
                            ) : null}
                            {item.body ? (
                                <p className="text-site-muted mt-1.5 max-w-[56ch] leading-relaxed">
                                    {item.body}
                                </p>
                            ) : null}
                        </li>
                    );
                }
                return (
                    <li key={i} className="min-w-0">
                        {icon ? (
                            <span className="border-site-border bg-site-surface text-site-fg mb-5 inline-flex size-12 items-center justify-center rounded-full border">
                                <FeatureIconMark name={icon} />
                            </span>
                        ) : null}
                        <h3 className="font-site-body text-site-fg text-[19px] font-semibold leading-snug [overflow-wrap:anywhere]">
                            {item.title}
                        </h3>
                        {value ? (
                            <p className="font-site-heading text-site-fg mt-1.5 text-[calc(1.4375rem*var(--site-heading-scale))] font-medium leading-tight [overflow-wrap:anywhere]">
                                {value}
                            </p>
                        ) : null}
                        {item.body ? (
                            <p className="text-site-muted mt-2 leading-relaxed">
                                {item.body}
                            </p>
                        ) : null}
                    </li>
                );
            })}
        </List>
    );

    return (
        <section className={LAYOUT_SECTION}>
            <div
                className={
                    beside
                        ? "grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16"
                        : undefined
                }
            >
                {content.heading || content.intro ? (
                    <div className="min-w-0">
                        {content.heading ? (
                            <h2 data-site-title="" className={layoutH2(look)}>
                                <EditableText field="heading">
                                    {content.heading}
                                </EditableText>
                            </h2>
                        ) : null}
                        <FeaturesIntro content={content} />
                    </div>
                ) : null}
                {points}
            </div>
            {isSteps && content.button ? (
                <div className="mt-12 [&>*]:w-full sm:[&>*]:w-auto">
                    <CtaButton content={content.button} />
                </div>
            ) : null}
            {note ? <FeaturesNote text={note} /> : null}
        </section>
    );
}

/** A point's icon, when it is one this build draws. */
function iconOf(name: string | undefined): FeatureIcon | undefined {
    return (FEATURE_ICONS as readonly string[]).includes(name ?? "")
        ? (name as FeatureIcon)
        : undefined;
}

/** Text a merchant actually wrote, or null for blank. */
function said(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}

/**
 * The line under the heading. `display` (template round 2) sets it as one
 * large line in the heading face, in the text colour — the ceramics
 * design's "Three variables, and not one of them behaves the same way
 * twice." Absent, the quiet paragraph it has always been.
 */
function FeaturesIntro({ content }: { content: RenderedFeatures }) {
    if (!content.intro) return null;
    return content.introStyle === "display" ? (
        <p className="font-site-heading text-site-fg mt-4 max-w-[40ch] text-pretty text-[calc(1.5625rem*var(--site-heading-scale))] font-normal leading-snug tracking-[-0.01em]">
            <EditableText field="intro">{content.intro}</EditableText>
        </p>
    ) : (
        <p className="text-site-body mt-4 max-w-[54ch] text-[19px] leading-relaxed">
            <EditableText field="intro">{content.intro}</EditableText>
        </p>
    );
}

/** The muted line under the points (template polish): a caveat, plain text. */
function FeaturesNote({ text }: { text: string }) {
    return (
        <p className="text-site-muted mt-8 max-w-2xl whitespace-pre-line text-[14px] leading-relaxed">
            {text}
        </p>
    );
}

/**
 * The `facts` look (template polish): a row of figures, each point's value
 * set large in the heading face with its title as the label under it —
 * "14 years / In practice". A description list, so a screen reader reads the
 * label with its figure. A point with no figure shows its title alone.
 */
function FactsRow({
    content,
    look,
}: {
    content: RenderedFeatures;
    look?: LookProps["look"];
}) {
    const items = content.items.filter((item) => said(item.title) !== null);
    if (items.length === 0) return null;
    const note = said(content.note);
    const lead = Boolean(content.heading) || Boolean(content.intro);
    return (
        <section className={LAYOUT_SECTION}>
            {content.heading ? (
                <h2 data-site-title="" className={layoutH2(look)}>
                    <EditableText field="heading">
                        {content.heading}
                    </EditableText>
                </h2>
            ) : null}
            <FeaturesIntro content={content} />
            <dl
                // A figure a column, a rule before each (board D): four
                // across at a desk, two on a tablet and a phone.
                className={cn(
                    "grid grid-cols-2 gap-x-6 gap-y-8 sm:gap-x-8",
                    items.length >= 4
                        ? "lg:grid-cols-4"
                        : items.length === 3 && "lg:grid-cols-3",
                    lead && "mt-14",
                )}
            >
                {items.map((item, i) => (
                    <div
                        key={i}
                        className="border-site-border flex min-w-0 flex-col-reverse border-l py-2 pl-4 sm:pl-7"
                    >
                        <dt className="text-site-muted mt-3 leading-snug">
                            {item.title}
                        </dt>
                        {said(item.value) ? (
                            <dd className="font-site-heading text-site-fg text-[calc(1.875rem*var(--site-heading-scale))] font-medium leading-[1.1] tracking-[-0.01em] [overflow-wrap:anywhere]">
                                {said(item.value)}
                            </dd>
                        ) : null}
                    </div>
                ))}
            </dl>
            {note ? <FeaturesNote text={note} /> : null}
        </section>
    );
}
