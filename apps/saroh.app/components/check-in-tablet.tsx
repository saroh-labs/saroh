"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Reads the tablet's page again when its code changes (DEC-313). */
export function TabletRefresh({ inMs }: { inMs: number }) {
    const router = useRouter();
    useEffect(() => {
        const t = setTimeout(() => router.refresh(), inMs);
        return () => clearTimeout(t);
    }, [inMs, router]);
    return null;
}
