"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const AGAIN_MS = 30_000;

/**
 * Refreshes after `inMs`, then every 30 seconds until stopped: nobody is at
 * the tablet to press reload. Asks the site first, as a refresh that fails
 * leaves the browser's own error page, which never comes back by itself.
 */
export function keepFresh(
    inMs: number,
    refresh: () => void,
    reachable: () => Promise<boolean>,
): () => void {
    let stopped = false;
    let t: ReturnType<typeof setTimeout>;
    const next = async () => {
        t = setTimeout(() => void next(), AGAIN_MS);
        if ((await reachable()) && !stopped) refresh();
    };
    t = setTimeout(() => void next(), inMs);
    return () => {
        stopped = true;
        clearTimeout(t);
    };
}

const siteAnswers = () =>
    fetch(window.location.href, { method: "HEAD", cache: "no-store" }).then(
        (r) => r.ok,
        () => false,
    );

/** Reads the tablet's page again when its code changes (DEC-313). */
export function TabletRefresh({ inMs }: { inMs: number }) {
    const router = useRouter();
    useEffect(
        () => keepFresh(inMs, () => router.refresh(), siteAnswers),
        [inMs, router],
    );
    return null;
}
