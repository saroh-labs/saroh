import type { FeatureIcon, RenderedFeatures } from "@saroh/block-contract";
import { FEATURE_ICONS, resolveVariant } from "@saroh/block-contract";

import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import type { LookProps } from "../look-context";
import { CtaButton } from "./cta";
import { FeatureIconMark } from "./feature-icon";
import { FeaturesBand } from "./features-band";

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
}: LookProps & {
    content: RenderedFeatures;
}) {
    const variant = resolveVariant("features", content);
    if (variant === "facts") return <FactsRow content={content} />;
    if (variant === "band") return <FeaturesBand content={content} />;
    const isSteps = variant === "steps";
    const isList = variant === "list" || isSteps;
    const List = isSteps ? "ol" : "ul";
    // Two columns (template polish): the list and steps looks only.
    const twoColumns = isList && content.columns === 2;
    const note = said(content.note);
    // Icons on Grid and List; a button under Steps (and Band's own).
    const icons = !isSteps;

    return (
        <section className="mx-auto w-full max-w-screen-xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]">
            {content.heading ? (
                <h2
                    data-site-title=""
                    className="font-site-heading text-site-fg text-[calc(1.875rem*var(--site-heading-scale))] font-bold tracking-tight"
                >
                    <EditableText field="heading">
                        {content.heading}
                    </EditableText>
                </h2>
            ) : null}
            <FeaturesIntro content={content} />

            <List
                className={
                    /*
                     * The grid caps at three columns rather than tracking the
                     * item count: a merchant with five points gets 3 + 2, not
                     * five columns squeezed to nothing. Single column on a
                     * phone in both looks — §18 makes the phone co-primary, and
                     * two columns at 375px is not a grid, it is two narrow
                     * strips.
                     */
                    isList
                        ? twoColumns
                            ? "mt-10 grid gap-[var(--site-grid-gap)] sm:grid-cols-2 sm:gap-x-10"
                            : "mt-10 grid gap-[var(--site-grid-gap)]"
                        : "mt-10 grid gap-[var(--site-grid-gap)] sm:grid-cols-2 lg:grid-cols-3"
                }
            >
                {content.items.map((item, i) => {
                    const icon = icons ? iconOf(item.icon) : undefined;
                    const at = icon && isList ? "col-start-2" : undefined;
                    return (
                        <li
                            key={i}
                            className={
                                isSteps
                                    ? "border-site-border grid grid-cols-[2.75rem_minmax(0,1fr)] items-baseline border-t pt-5"
                                    : isList
                                      ? icon
                                          ? "border-site-border grid grid-cols-[2.75rem_minmax(0,1fr)] border-t pt-5"
                                          : "border-site-border border-t pt-5"
                                      : "rounded-[var(--site-radius)]"
                            }
                        >
                            {icon ? (
                                isList ? (
                                    <FeatureIconMark
                                        name={icon}
                                        size={26}
                                        className="text-site-fg row-span-3 mt-0.5"
                                    />
                                ) : (
                                    <span className="border-site-border bg-site-surface text-site-fg mb-5 inline-flex size-12 items-center justify-center rounded-full border">
                                        <FeatureIconMark name={icon} />
                                    </span>
                                )
                            ) : null}
                            {isSteps ? (
                                <span
                                    aria-hidden="true"
                                    className="font-site-heading text-site-accent-text text-[15px] tabular-nums"
                                >
                                    {String(i + 1).padStart(2, "0")}
                                </span>
                            ) : null}
                            <h3
                                className={
                                    at
                                        ? "font-site-heading text-site-fg col-start-2 text-[calc(1.125rem*var(--site-heading-scale))] font-semibold"
                                        : "font-site-heading text-site-fg text-[calc(1.125rem*var(--site-heading-scale))] font-semibold"
                                }
                            >
                                {item.title}
                            </h3>
                            {said(item.value) ? (
                                <p
                                    className={cn(
                                        "font-site-heading text-site-fg mt-1.5 text-[calc(1.4375rem*var(--site-heading-scale))] font-medium leading-tight tracking-[-0.01em] [overflow-wrap:anywhere]",
                                        (isSteps || at) && "col-start-2",
                                    )}
                                >
                                    {said(item.value)}
                                </p>
                            ) : null}
                            {item.body ? (
                                <p
                                    className={
                                        isSteps || at
                                            ? "text-site-body col-start-2 mt-2 max-w-2xl leading-relaxed"
                                            : isList
                                              ? "text-site-body mt-2 max-w-2xl leading-relaxed"
                                              : "text-site-body mt-2 leading-relaxed"
                                    }
                                >
                                    {item.body}
                                </p>
                            ) : null}
                        </li>
                    );
                })}
            </List>
            {isSteps && content.button ? (
                <div className="mt-10 [&>*]:w-full sm:[&>*]:w-auto">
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
        <p className="text-site-body mt-3 max-w-2xl text-lg">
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
function FactsRow({ content }: { content: RenderedFeatures }) {
    const items = content.items.filter((item) => said(item.title) !== null);
    if (items.length === 0) return null;
    const note = said(content.note);
    const lead = Boolean(content.heading) || Boolean(content.intro);
    return (
        <section className="mx-auto w-full max-w-screen-xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]">
            {content.heading ? (
                <h2
                    data-site-title=""
                    className="font-site-heading text-site-fg text-[calc(1.875rem*var(--site-heading-scale))] font-bold tracking-tight"
                >
                    <EditableText field="heading">
                        {content.heading}
                    </EditableText>
                </h2>
            ) : null}
            <FeaturesIntro content={content} />
            <dl
                className={cn(
                    "flex flex-wrap gap-x-12 gap-y-6",
                    lead && "mt-8",
                )}
            >
                {items.map((item, i) => (
                    <div key={i} className="flex min-w-0 flex-col-reverse">
                        <dt className="text-site-muted mt-1 text-[13px] leading-snug">
                            {item.title}
                        </dt>
                        {said(item.value) ? (
                            <dd className="font-site-heading text-site-fg text-[calc(1.5625rem*var(--site-heading-scale))] font-medium leading-tight tracking-[-0.01em] [overflow-wrap:anywhere]">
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
