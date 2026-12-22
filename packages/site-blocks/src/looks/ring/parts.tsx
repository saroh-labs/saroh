"use client";

import { sectionFrameOf } from "@saroh/block-contract";
import { useContext } from "react";

import { EditableText, EditableTextContext } from "../../editable-text";
import { FieldText } from "../../field-styles";
import { Emphasised } from "../../lib/emphasis";
import type { ImagePlace } from "../../lib/site-image";
import { siteImage } from "../../lib/site-image";
import type { IwPhoto } from "../ironworks/parts";

/** A photo as the board draws it: black and white, hard contrast, cropped. */
export function RgImg({
    image,
    place = "below",
    sizes,
    className,
    alt,
}: {
    image: IwPhoto;
    place?: ImagePlace;
    sizes: string;
    className?: string;
    /** In place of the photo's own words (a decorative copy says none). */
    alt?: string;
}) {
    return (
        // Remote images from any tenant origin: a plain <img>, as every block's.
        <img
            src={image.src}
            alt={alt ?? image.alt ?? ""}
            width={image.width}
            height={image.height}
            {...siteImage(place, {
                src: image.src,
                width: image.width,
                placeholder: image.placeholder,
                widths: image.widths,
                sizes,
                focus: image.focus,
            })}
            className={["rg-ph", className].filter(Boolean).join(" ")}
        />
    );
}

/**
 * A block's words under their field, typed on the page in the editor; on a
 * site, a heading's starred words set as the board sets them, whichever
 * field holds the heading (`EditableText` stars only `heading`).
 */
export function RgText({ field, text }: { field: string; text: string }) {
    const editing = useContext(EditableTextContext) !== null;
    return editing ? (
        <EditableText field={field}>{text}</EditableText>
    ) : (
        <FieldText field={field}>
            <Emphasised text={text} />
        </FieldText>
    );
}

/**
 * The board's round marker over a section: its word (the section's own
 * label when it has one), the count outlined, a rule to the edge. The
 * count is the page's own (a CSS counter), so a hidden section skips none.
 */
export function Round({ content }: { content: unknown }) {
    return (
        <div className="rg-rnd">
            <span className="lb">
                {sectionFrameOf(content).eyebrow ?? "Round"}
            </span>
            <span className="d ol rg-rnd-n" aria-hidden="true" />
            <i aria-hidden="true" />
        </div>
    );
}

/** A coach's or member's face where the read gives only a name. */
export function Face({ name }: { name: string }) {
    return (
        <span className="rg-face" aria-hidden="true">
            {name.trim().charAt(0)}
        </span>
    );
}

function Svg({
    size,
    width = 2,
    children,
}: {
    size: number;
    width?: number;
    children: React.ReactNode;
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

export const Person = ({ size = 16 }: { size?: number }) => (
    <Svg size={size}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
    </Svg>
);
export const Chevron = () => (
    <Svg size={20} width={2.6}>
        <path d="M6 9l6 6 6-6" />
    </Svg>
);
