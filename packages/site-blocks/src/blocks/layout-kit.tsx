import type { LookId, RenderedTestimonials } from "@saroh/block-contract";

import { withElement } from "../element-theme";
import { FieldText } from "../field-styles";
import { Emphasised } from "../lib/emphasis";
import { phoneText } from "../lib/phone";
import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import type { BusinessReach } from "../reach-links";
import { ctaClasses } from "./cta";
import { FRONT_TYPE, frontButton } from "./look-front";

/**
 * The pieces the 5 Dec layouts (U6) share: a section's heading and its
 * buttons in Classic or a look, a layout's photo, and the Call, WhatsApp
 * and Message row. Drawn from `--site-*` only (G2, G7); every button is
 * 44px tall at every width.
 */

/** The page-wide section box every layout sits in. */
export const LAYOUT_SECTION =
    "mx-auto w-full max-w-screen-xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]";

/**
 * Classic's section heading, without a colour for a band that sets its
 * own: 34px on a phone, 46px on a desk, the one size the 5 Dec boards
 * give every section heading.
 */
export const LAYOUT_H2_SIZE =
    "font-site-heading text-[calc(clamp(2.125rem,1.6vw_+_1.6rem,2.875rem)*var(--site-heading-scale))] font-semibold leading-[1.1] tracking-[-0.01em] [overflow-wrap:anywhere]";

/** A section's heading: the look's, or Classic's. */
export function layoutH2(look?: LookId): string {
    return look ? FRONT_TYPE[look].h2 : `text-site-fg ${LAYOUT_H2_SIZE}`;
}

/**
 * Classic's button size on the 5 Dec layouts: 48px tall, 16px, 24px each
 * side (the boards' `.btn`). `ctaClasses` draws the same size since Q13
 * (DEC-295); this stays for the layouts that name it.
 */
export const LAYOUT_BUTTON_SIZE = "min-h-12 px-6 text-base";

/** A filled or an outline button: the look's, or Classic's primary/secondary. */
export function layoutButton(
    look: LookId | undefined,
    kind: "fill" | "outline",
    className?: string,
): string {
    return look
        ? frontButton(look, kind, cn("min-h-11", className))
        : cn(
              ctaClasses(kind === "fill" ? "primary" : "secondary"),
              LAYOUT_BUTTON_SIZE,
              "gap-2",
              className,
          );
}

/**
 * A section's head as the boards draw it (DEC-295): the heading and its
 * line on the page's left edge, and anything at the end (a count, the way
 * to every product or service) level with the line. Wraps rather than
 * squeezing the heading. Draws nothing with nothing in it.
 */
export function SectionHead({
    title,
    intro,
    end,
    look,
    titleClass,
    className,
}: {
    title?: React.ReactNode;
    intro?: React.ReactNode;
    end?: React.ReactNode;
    look?: LookId;
    /** The heading's classes, where a block keeps its own. */
    titleClass?: string;
    className?: string;
}) {
    if (!title && !intro && !end) return null;
    return (
        <div
            className={cn(
                "flex flex-wrap items-end justify-between gap-x-8 gap-y-3",
                className,
            )}
        >
            <div className="grid min-w-0 max-w-[60ch] gap-2.5">
                {title ? (
                    <h2
                        data-site-title=""
                        className={titleClass ?? layoutH2(look)}
                    >
                        {typeof title === "string" ? (
                            <FieldText field="heading">
                                <Emphasised text={title} />
                            </FieldText>
                        ) : (
                            title
                        )}
                    </h2>
                ) : null}
                {intro ? (
                    <p className="text-site-muted whitespace-pre-line text-[17px] leading-relaxed">
                        {typeof intro === "string" ? (
                            <FieldText field="intro">{intro}</FieldText>
                        ) : (
                            intro
                        )}
                    </p>
                ) : null}
            </div>
            {end ? (
                <div className="flex shrink-0 flex-wrap items-baseline gap-x-5 gap-y-1">
                    {end}
                </div>
            ) : null}
        </div>
    );
}

/**
 * A block's section with its head over what it lists (DEC-295): the frame
 * Plans and the product grid share. Anything else (a cut-off line, a
 * note) goes in as children.
 */
export function LayoutFrame({
    children,
    ...head
}: Omit<React.ComponentProps<typeof SectionHead>, "className"> & {
    children: React.ReactNode;
}) {
    return (
        <section className={LAYOUT_SECTION}>
            <SectionHead {...head} className="mb-8 md:mb-10" />
            {children}
        </section>
    );
}

type LayoutImage = NonNullable<RenderedTestimonials["image"]>;

/** A layout's photo, filling its box; nothing without one. */
export function LayoutPhoto({
    image,
    sizes,
    className,
}: {
    image: LayoutImage | undefined;
    sizes: string;
    className?: string;
}) {
    if (!image?.src) return null;
    return (
        // Remote publication images from tenant origins: a plain <img>, as
        // every block's, avoids next/image's per-domain allowlist.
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
                    sizes,
                }),
            )}
            className={cn("h-full w-full object-cover", className)}
        />
    );
}

/** A section's own words for Call, WhatsApp and Message. */
export interface AskLabels {
    callLabel?: string | null;
    whatsappLabel?: string | null;
    messageLabel?: string | null;
}

/** Whether there is a way to ask: a phone, WhatsApp, an email or a form. */
export function canAsk(
    reach: BusinessReach | null | undefined,
    askHref: string | null | undefined,
): boolean {
    return [reach?.phone, reach?.whatsapp, reach?.email, askHref].some(Boolean);
}

/**
 * Call, WhatsApp and Message, each a 44px button, from the business's
 * public contact read (the footer's). Message opens the enquiry form when
 * the site has one, else an email. Nothing set draws nothing.
 */
export function AskRow({
    reach,
    askHref,
    look,
    className,
    labels,
}: {
    reach: BusinessReach | null | undefined;
    askHref?: string | null;
    look?: LookId;
    className?: string;
    /** The section's own words for the buttons; absent, the defaults. */
    labels?: AskLabels;
}) {
    if (!canAsk(reach, askHref)) return null;
    const button = layoutButton(look, "outline");
    const message = askHref ?? (reach?.email ? `mailto:${reach.email}` : null);
    return (
        <p
            data-ask-row=""
            className={cn("flex flex-wrap items-center gap-2", className)}
        >
            {reach?.phone ? (
                <a
                    href={`tel:${reach.phone}`}
                    aria-label={`${said(labels?.callLabel) ?? "Call"} ${phoneText(reach.phone)}`}
                    className={button}
                >
                    {said(labels?.callLabel) ?? "Call"}
                </a>
            ) : null}
            {reach?.whatsapp ? (
                <a
                    href={reach.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={button}
                >
                    {said(labels?.whatsappLabel) ?? "WhatsApp"}
                </a>
            ) : null}
            {message ? (
                <a href={message} className={button}>
                    {said(labels?.messageLabel) ?? "Message"}
                </a>
            ) : null}
        </p>
    );
}

/** Words the owner typed, or null for none. */
export function said(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}
