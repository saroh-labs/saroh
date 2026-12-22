"use client";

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

export const Bolt = () => (
    <svg
        width={26}
        height={26}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
    </svg>
);
