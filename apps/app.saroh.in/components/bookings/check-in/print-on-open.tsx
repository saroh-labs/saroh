"use client";

import { useEffect } from "react";

/** Opens the print window once the poster is drawn. */
export function PrintOnOpen() {
    useEffect(() => {
        const t = setTimeout(() => window.print(), 300);
        return () => clearTimeout(t);
    }, []);
    return null;
}
