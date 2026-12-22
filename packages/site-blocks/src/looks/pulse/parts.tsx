import type { ReactNode } from "react";

import { cn } from "../../lib/utils";
import type { IwPhoto } from "../ironworks/parts";
import { IwImg } from "../ironworks/parts";

/**
 * A photo as Pulse's board draws it: in two colours, the accent under the
 * photo and a dark floor over it (`.pz-duo`); every second one the other
 * pair (`alt`), as the board alternates them.
 */
export function Duo({
    image,
    alt,
    sizes,
    other = false,
    priority = false,
    className,
}: {
    image: IwPhoto | null;
    /** In place of the photo's own words (a decorative copy says none). */
    alt?: string;
    sizes: string;
    /** The board's second pair of colours. */
    other?: boolean;
    priority?: boolean;
    className?: string;
}) {
    return (
        <span className={cn("pz-duo", other && "pz-v", className)}>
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

function Svg({
    size,
    width = 2.4,
    children,
}: {
    size: number;
    width?: number;
    children: ReactNode;
}) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={width}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {children}
        </svg>
    );
}

export const Bolt = ({ size = 26 }: { size?: number }) => (
    <Svg size={size}>
        <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
    </Svg>
);
export const Plus = () => (
    <Svg size={20} width={2.6}>
        <path d="M12 5v14M5 12h14" />
    </Svg>
);
export const Chat = () => (
    <Svg size={18}>
        <path d="M4 20l1.6-4.2A8 8 0 1 1 9 19.3z" />
    </Svg>
);

/** A coach's face where the read gives only a name: their initial. */
export function Face({ name }: { name: string }) {
    return (
        <span className="pz-face" aria-hidden="true">
            {name.trim().charAt(0)}
        </span>
    );
}

/** "6:30 am" as the board sets a time: the clock large, am or pm small. */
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
        <p className={cn("d pz-num", className)}>
            {t}
            <span>{ap}</span>
        </p>
    );
}
