import type { LookId, RenderedPerson } from "@saroh/block-contract";

import { withElement } from "../element-theme";
import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import { CtaButton } from "./cta";
import { FrontCta, said } from "./look-front";
import { InitialsArch } from "./no-photo";

type PersonImage = RenderedPerson["image"];

/** A person's own photo, filling the box its caller shapes. */
function PersonPhoto({
    image,
    src,
    sizes,
    className,
}: {
    image: PersonImage;
    src: string;
    sizes: string;
    className: string;
}) {
    return (
        // A merchant's own photo, a plain <img> as every block's.
        <img
            src={src}
            alt={image?.alt ?? ""}
            width={image?.width}
            height={image?.height}
            {...withElement(
                "image",
                image,
                siteImage("below", {
                    src,
                    width: image?.width,
                    placeholder: image?.placeholder,
                    widths: image?.widths,
                    sizes,
                }),
            )}
            className={cn("bg-site-surface w-full object-cover", className)}
        />
    );
}

/** The person's photo, or their initials in the arch, in one shape. */
export function Face({
    name,
    image,
    sizes,
    shape,
    type,
    arched = false,
}: {
    name: string;
    image: PersonImage;
    sizes: string;
    /** The box both draw in (`aspect-[4/5]`). */
    shape: string;
    /** The initials' size. */
    type: string;
    /** The photo takes the arch's round top too (the team's tiles). */
    arched?: boolean;
}) {
    const src = said(image?.src);
    return src ? (
        <PersonPhoto
            image={image}
            src={src}
            sizes={sizes}
            className={cn(
                shape,
                arched
                    ? "rounded-b-sm rounded-t-full"
                    : "rounded-[var(--site-radius-photo,var(--site-radius))]",
            )}
        />
    ) : (
        <InitialsArch name={name} className={cn(shape, type)} />
    );
}

/** The person's button: the look's under a look, Classic's otherwise. */
export function PersonCta(props: {
    content: RenderedPerson;
    siteLook?: LookId;
}) {
    const { content, siteLook } = props;
    if (!content.cta) return null;
    return siteLook ? (
        <FrontCta content={content.cta} look={siteLook} />
    ) : (
        <CtaButton content={content.cta} />
    );
}
