"use client";

import type { ReactNode } from "react";
import { createContext, useContext } from "react";

import type { FieldStyles } from "@saroh/block-contract";

import { elementTextStyle } from "./text-theme";

/**
 * One section's element styles (DEC-295, `content.fieldStyles`), handed to
 * the pieces that draw a field's words: `EditableText` and the shared
 * section head. Provided by `SectionRenderer` only for a section that has
 * some, so every other page is what it was.
 */
const FieldStylesContext = createContext<FieldStyles | null>(null);

export function FieldStylesProvider({
    styles,
    children,
}: {
    styles: FieldStyles;
    children: ReactNode;
}) {
    return (
        <FieldStylesContext.Provider value={styles}>
            {children}
        </FieldStylesContext.Provider>
    );
}

/**
 * A field's words with the field's own style (`heading`, `intro`) as an
 * inline style on a span round them: the closest level, so it beats the
 * section's and the site's. No span for a field nobody styled.
 */
export function FieldText({
    field,
    children,
}: {
    field: string;
    children: ReactNode;
}) {
    const style = elementTextStyle(useContext(FieldStylesContext)?.[field]);
    if (!style) return children;
    return (
        <span data-site-field={field} style={style}>
            {children}
        </span>
    );
}
