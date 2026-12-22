"use client";

import { sectionFrameOf } from "@saroh/block-contract";
import type { ReactNode } from "react";
import { useContext } from "react";

import { EditableText, EditableTextContext } from "../../editable-text";
import { FieldText } from "../../field-styles";
import { Emphasised } from "../../lib/emphasis";
import type { ImagePlace } from "../../lib/site-image";
import type { IwPhoto } from "../ironworks/parts";
import { IwImg } from "../ironworks/parts";

/** A section's small label over its heading, where the owner wrote one. */
export const eyebrowOf = (content: unknown) => sectionFrameOf(content).eyebrow;

/** The label with its hairline running to the edge (the board's `.ix`). */
export function Eyebrow({ children }: { children: string | undefined }) {
    return children ? <p className="ix">{children}</p> : null;
}

/**
 * A heading's words with their starred ones marked for the look's italic
 * (`lib/emphasis.tsx`), in any field; in the editor, typed in place.
 */
export function Words({
    field,
    children,
}: {
    field: string;
    children: string;
}) {
    const host = useContext(EditableTextContext);
    if (host || field === "heading") {
        return <EditableText field={field}>{children}</EditableText>;
    }
    return (
        <FieldText field={field}>
            <Emphasised text={children} />
        </FieldText>
    );
}

/** A photo as the board draws it: square, in colour, cropped to its box. */
export function ClImg({
    image,
    place,
    sizes,
    className,
    alt,
}: {
    image: IwPhoto;
    place?: ImagePlace;
    sizes: string;
    className?: string;
    alt?: string;
}) {
    return (
        <IwImg
            image={image}
            place={place}
            sizes={sizes}
            alt={alt}
            className={["cl-ph", className].filter(Boolean).join(" ")}
        />
    );
}

function Svg({
    size,
    width = 1.6,
    cap = "round",
    children,
}: {
    size: number;
    width?: number;
    cap?: "round" | "square";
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
            strokeLinecap={cap}
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {children}
        </svg>
    );
}

export const Arrow = ({ size = 16 }: { size?: number }) => (
    <Svg size={size}>
        <path d="M5 12h14M13 6l6 6-6 6" />
    </Svg>
);
export const Tick = ({
    size = 18,
    width = 1.8,
}: {
    size?: number;
    width?: number;
}) => (
    <Svg size={size} width={width}>
        <path d="M5 12l5 5L20 7" />
    </Svg>
);
export const Chevron = () => (
    <Svg size={18} cap="square">
        <path d="M6 9l6 6 6-6" />
    </Svg>
);
export const Pin = () => (
    <Svg size={20}>
        <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
        <circle cx="12" cy="10" r="2.5" />
    </Svg>
);
export const Chat = () => (
    <Svg size={16}>
        <path d="M4 20l1.5-4A8 8 0 1 1 9 19.5z" />
    </Svg>
);
export const Phone = () => (
    <Svg size={16}>
        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
    </Svg>
);
export const Compass = () => (
    <Svg size={16}>
        <path d="M3 11l18-8-8 18-2-8z" />
    </Svg>
);
