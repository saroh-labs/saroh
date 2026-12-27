"use client";

import { StrokeSvg } from "../../lib/stroke-svg";
import { cn } from "../../lib/utils";
import type { IwPhoto } from "../ironworks/parts";
import { IwImg } from "../ironworks/parts";

/**
 * A photo as Pulse's board draws it: in two colours, the accent under the
 * photo and a dark floor over it (`.pz-duo`).
 */
export function Duo({
    image,
    alt,
    sizes,
    priority = false,
    className,
}: {
    image: IwPhoto | null;
    /** In place of the photo's own words (a decorative copy says none). */
    alt?: string;
    sizes: string;
    priority?: boolean;
    className?: string;
}) {
    return (
        <span className={cn("pz-duo", className)}>
            {image ? (
                <IwImg
                    image={image}
                    alt={alt}
                    sizes={sizes}
                    place={priority ? "first-hero" : "below"}
                />
            ) : null}
        </span>
    );
}

export const Bolt = ({ size = 26 }: { size?: number }) => (
    <StrokeSvg size={size} width={2.4}>
        <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
    </StrokeSvg>
);

/** A clock time as the board sets it: the figures huge, am or pm small. */
export function Time({
    t,
    ap,
    className,
}: {
    t: string;
    ap: string;
    className?: string;
}) {
    return (
        <span className={cn("d", className)}>
            {t}
            <small>{ap}</small>
        </span>
    );
}
