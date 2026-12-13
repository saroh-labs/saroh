import type { RenderedFeatures } from "@saroh/block-contract";

import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import { CtaButton } from "./cta";
import { LAYOUT_H2_SIZE, LAYOUT_SECTION } from "./layout-kit";

/**
 * Highlights' `band` layout (BLOCK-MAP §3 block 2, board LAHighlights
 * "Band"): the Facts row's fields on a full-width band in the site's band
 * colour, the one Call to action uses, so every word on it is drawn from
 * the band's own text colour (never the accent, which may be the band).
 * For a promise worth stopping on: house rules, pickup, delivery.
 *
 * Each point: its figure large when it has one, its title, its line. The
 * heading is optional; with no points the section is left out. A button
 * under the points (`button`, U4) closes the band only when one is set.
 */
export function FeaturesBand({ content }: { content: RenderedFeatures }) {
    const items = content.items.filter((item) => said(item.title) !== null);
    if (items.length === 0) return null;
    const note = said(content.note);
    const heading = said(content.heading);
    const intro = said(content.intro);
    return (
        <section
            data-site-ground="cta"
            data-features-band=""
            className="bg-site-cta-bg text-site-cta-fg w-full py-[var(--site-section-padding)]"
        >
            <div className={cn(LAYOUT_SECTION, "py-0")}>
                {heading ? (
                    <h2
                        data-site-title=""
                        className={cn(LAYOUT_H2_SIZE, "max-w-[16ch]")}
                    >
                        <EditableText field="heading">{heading}</EditableText>
                    </h2>
                ) : null}
                {intro ? (
                    <p className="mt-4 max-w-[54ch] text-[19px] leading-relaxed opacity-[0.82]">
                        <EditableText field="intro">{intro}</EditableText>
                    </p>
                ) : null}
                <ul
                    // One rule over the row (board E): the lead of each
                    // point large in the heading face, its line under it in
                    // the band's text at 82%. On a phone each point takes
                    // its own rule.
                    className={cn(
                        "sm:border-site-cta-fg/25 grid sm:grid-cols-2 sm:gap-x-12 sm:gap-y-10 sm:border-t sm:pt-10",
                        items.length >= 4
                            ? "lg:grid-cols-4"
                            : items.length === 3 && "lg:grid-cols-3",
                        heading !== null || intro !== null
                            ? "mt-5 sm:mt-14"
                            : undefined,
                    )}
                >
                    {items.map((item, i) => {
                        const value = said(item.value);
                        const body = said(item.body);
                        return (
                            <li
                                key={i}
                                className="border-site-cta-fg/25 grid min-w-0 content-start gap-1.5 border-t py-5 sm:gap-3 sm:border-t-0 sm:py-0"
                            >
                                {/* The figure leads where there is one; else the title. */}
                                <h3 className="font-site-heading text-[calc(2.125rem*var(--site-heading-scale))] font-normal leading-[1.05] [overflow-wrap:anywhere] sm:text-[calc(3rem*var(--site-heading-scale))]">
                                    {value ?? item.title}
                                </h3>
                                {value ? (
                                    <p className="text-[17px] font-semibold leading-snug opacity-[0.82] sm:text-[18px]">
                                        {item.title}
                                    </p>
                                ) : null}
                                {body ? (
                                    <p className="text-[17px] leading-relaxed opacity-[0.82] sm:text-[18px]">
                                        {body}
                                    </p>
                                ) : null}
                            </li>
                        );
                    })}
                </ul>
                {content.button ? (
                    <div className="mt-8 sm:mt-12 [&>*]:w-full sm:[&>*]:w-auto">
                        <CtaButton content={content.button} surface="band" />
                    </div>
                ) : null}
                {note ? (
                    <p className="mt-8 max-w-2xl whitespace-pre-line text-[14px] leading-relaxed">
                        {note}
                    </p>
                ) : null}
            </div>
        </section>
    );
}

function said(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}
