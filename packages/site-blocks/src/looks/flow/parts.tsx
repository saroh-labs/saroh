"use client";

import type { CSSProperties, ReactNode } from "react";
import { useContext } from "react";

import { EditableText, EditableTextContext } from "../../editable-text";
import { FieldText } from "../../field-styles";
import { Emphasised } from "../../lib/emphasis";

/** Photos, and what a merchant wrote, as the pilot reads them. */
export { IwImg as FlImg, photoOf, said } from "../ironworks/parts";

/** The board's line icons: 1.8 wide, round ends. */
function Svg({
    size,
    width = 1.8,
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

export const Arrow = ({ size = 18 }: { size?: number }) => (
    <Svg size={size}>
        <path d="M5 12h14M13 6l6 6-6 6" />
    </Svg>
);
export const Tick = ({ size = 18 }: { size?: number }) => (
    <Svg size={size} width={2.2}>
        <path d="M5 12l5 5L20 7" />
    </Svg>
);
export const Chevron = () => (
    <Svg size={18}>
        <path d="M6 9l6 6 6-6" />
    </Svg>
);
export const Clock = () => (
    <Svg size={16}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
    </Svg>
);
export const Pin = () => (
    <Svg size={22}>
        <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
        <circle cx="12" cy="10" r="2.5" />
    </Svg>
);
export const Chat = () => (
    <Svg size={18}>
        <path d="M4 20l1.5-4A8 8 0 1 1 9 19.5z" />
    </Svg>
);
export const Phone = () => (
    <Svg size={18}>
        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
    </Svg>
);
export const Directions = () => (
    <Svg size={18}>
        <path d="M3 11l18-8-8 18-2-8z" />
    </Svg>
);

/**
 * A section's own words: typed into on the editor's canvas, and a
 * heading's starred words set in the board's italic everywhere else
 * (`EditableText` stars only the field named "heading"; a section's
 * "title" is one too).
 */
export function Words({
    field,
    children,
}: {
    field: string;
    children: string;
}) {
    const editing = useContext(EditableTextContext) !== null;
    return editing || field === "heading" ? (
        <EditableText field={field}>{children}</EditableText>
    ) : (
        <FieldText field={field}>
            <Emphasised text={children} />
        </FieldText>
    );
}

/** A section's small label over its heading, then the heading. */
export function Head({
    eyebrow,
    field,
    heading,
}: {
    eyebrow?: string | null;
    field: string;
    heading: string | null;
}) {
    if (!eyebrow && !heading) return null;
    return (
        <div className="fl-hd">
            {eyebrow ? <span className="lb">{eyebrow}</span> : null}
            {heading ? (
                <h2 className="fl-h2">
                    <Words field={field}>{heading}</Words>
                </h2>
            ) : null}
        </div>
    );
}

/** A count a grid lays its columns by (`--n`), never past the board's. */
export const cols = (n: number, most: number) =>
    ({ "--n": Math.max(1, Math.min(n, most)) }) as CSSProperties;
