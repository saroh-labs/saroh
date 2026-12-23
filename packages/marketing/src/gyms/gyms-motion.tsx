"use client";

import { useEffect, useRef } from "react";

import { startMotion } from "./motion";

/** Starts the page's motion over the markup it sits in, and stops it on leaving. */
export function GymsMotion() {
    const here = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        const root = here.current?.closest<HTMLElement>(".gymp");
        return root ? startMotion(root) : undefined;
    }, []);
    return <span ref={here} hidden />;
}
