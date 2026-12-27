"use client";

import type { ReactNode } from "react";
import { useContext } from "react";

import { EditableText, EditableTextContext } from "../../editable-text";
import { FieldText } from "../../field-styles";
import { Emphasised } from "../../lib/emphasis";
import { StrokeSvg } from "../../lib/stroke-svg";

import type { ImagePlace } from "../../lib/site-image";
import { siteImage } from "../../lib/site-image";
import { cx } from "../kit";
import { useKit } from "../kit-scope";

/** A photo as the board draws it: square, black and white, cropped. */
export interface IwPhoto {
    src: string;
    alt?: string;
    width?: number;
    height?: number;
    focus?: { x: number; y: number };
    placeholder?: string | null;
    widths?: readonly number[] | null;
}

export function IwImg({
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
    const kit = useKit();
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
            className={cx(kit, ["iw-ph", className].filter(Boolean).join(" "))}
        />
    );
}

/** The photo in a block's content, when it has one. */
export function photoOf(value: unknown): IwPhoto | null {
    if (!value || typeof value !== "object") return null;
    const v = value as Record<string, unknown>;
    return typeof v.src === "string" && v.src.trim() !== ""
        ? (v as unknown as IwPhoto)
        : null;
}

/**
 * A block's words under their field, typed on the page in the editor; on a
 * site, a heading's starred words marked for the look to set, whichever
 * field holds the heading (`EditableText` stars only `heading`).
 */
export function StarText({ field, text }: { field: string; text: string }) {
    const editing = useContext(EditableTextContext) !== null;
    return editing ? (
        <EditableText field={field}>{text}</EditableText>
    ) : (
        <FieldText field={field}>
            <Emphasised text={text} />
        </FieldText>
    );
}

/** Something a merchant actually wrote, or null for blank. */
export function said(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const t = value.trim();
    return t === "" ? null : t;
}

/**
 * How far an opening headline is too long for the board's size on a phone:
 * "m" for a word such as "Strength", "l" for a longer word or line.
 */
export function headlineLength(heading: string): "m" | "l" | undefined {
    const words = heading.split(/[\s*.,;:!?]+/);
    const longest = Math.max(...words.map((w) => w.length));
    if (longest >= 10 || heading.length > 40) return "l";
    return longest >= 8 ? "m" : undefined;
}

/** A gym look's mark: the shared frame at the boards' 2px stroke. */
function Svg({
    size,
    width = 2,
    children,
}: {
    size: number;
    width?: number;
    children: ReactNode;
}) {
    return (
        <StrokeSvg size={size} width={width}>
            {children}
        </StrokeSvg>
    );
}

export const Arrow = ({ size = 18 }: { size?: number }) => (
    <Svg size={size} width={2.4}>
        <path d="M5 12h14" />
        <path d="M13 6l6 6-6 6" />
    </Svg>
);
export const Tick = ({ size = 18 }: { size?: number }) => (
    <Svg size={size} width={2.6}>
        <path d="M5 12l5 5L20 7" />
    </Svg>
);
export const Chevron = () => (
    <Svg size={26} width={2.6}>
        <path d="M6 9l6 6 6-6" />
    </Svg>
);
export const Clock = ({ size = 16 }: { size?: number }) => (
    <Svg size={size}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
    </Svg>
);
export const Pin = ({
    size = 18,
    width = 2,
}: {
    size?: number;
    width?: number;
}) => (
    <Svg size={size} width={width}>
        <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
        <circle cx="12" cy="9.5" r="2.5" />
    </Svg>
);
export const Chat = () => (
    <Svg size={18}>
        <path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5z" />
    </Svg>
);
export const Phone = () => (
    <Svg size={18}>
        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
    </Svg>
);

/**
 * A coach's face: their photo where the read has one (`staffPhotoUrl`,
 * DEC-318), else their initial.
 */
export function Face({ name, photo }: { name: string; photo?: string | null }) {
    const kit = useKit();
    if (photo) {
        return (
            // Remote media from any tenant origin: a plain <img>.
            <img
                src={photo}
                alt=""
                width={64}
                height={64}
                {...siteImage("below", { src: photo, sizes: "64px" })}
                style={{ objectFit: "cover" }}
                className={cx(kit, "iw-face")}
            />
        );
    }
    return (
        <span className={cx(kit, "iw-face")} aria-hidden="true">
            {name.trim().charAt(0)}
        </span>
    );
}

/** A section head: the heading left, its line right (desk). */
export function SectionHead({
    heading,
    headingField,
    intro,
    introField = "intro",
}: {
    heading: string | null;
    headingField: string;
    intro: string | null;
    introField?: string;
}) {
    const kit = useKit();
    if (!heading && !intro) return null;
    return (
        <div className={cx(kit, "iw-head")}>
            {heading ? (
                <h2 className={cx(kit, "d iw-h2")}>
                    <StarText field={headingField} text={heading} />
                </h2>
            ) : (
                <span />
            )}
            {intro ? (
                <p className="mk">
                    <EditableText field={introField}>{intro}</EditableText>
                </p>
            ) : null}
        </div>
    );
}
