"use client";

import { createContext, useContext } from "react";

/**
 * The site's name as the canvas draws it, for fields whose empty value the
 * page fills with words that name the business (the Big button's heading).
 * Outside the editor it is null.
 */
export const EditorSiteName = createContext<string | null>(null);

export function useEditorSiteName(): string | null {
    return useContext(EditorSiteName);
}
