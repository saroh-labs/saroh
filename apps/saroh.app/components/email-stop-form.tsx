"use client";

import { ctaClasses, destructiveAlertClasses } from "@saroh/site-blocks";
import { cn } from "@saroh/ui/lib/utils";
import { useState, useTransition } from "react";

import { changeEmailStop } from "@/app/stop/[token]/actions";
import type { EmailStopView } from "@/lib/email-stops";

/**
 * Ask, then say it's done, with an Undo (DEC-305): "Stop back-in-stock
 * emails from Prana Yoga Studio?" → Stop → "Done. You won't get these
 * again."
 */
export function EmailStopForm({
    token,
    stop,
}: {
    token: string;
    stop: EmailStopView;
}) {
    const [stopped, setStopped] = useState(stop.stopped);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const change = (next: boolean) => {
        setError(null);
        startTransition(async () => {
            const res = await changeEmailStop(token, next);
            if (res.ok) setStopped(next);
            else setError(res.message);
        });
    };

    return (
        <section className="mx-auto w-full max-w-xl px-5 py-12 sm:px-8 sm:py-16">
            <p className="text-sm text-site-muted">{stop.business}</p>
            <h1
                className="mt-1 text-2xl font-bold tracking-tight text-site-fg"
                aria-live="polite"
            >
                {stopped
                    ? "Done. You won't get these again."
                    : `Stop ${stop.emails} from ${stop.business}?`}
            </h1>
            <p className="mt-2 text-site-muted">
                {stopped
                    ? `${stop.business} won't send you ${stop.emails}. You'll still get the emails you need, like codes, bookings and bills.`
                    : `You'll still get the emails you need, like codes, bookings and bills.`}
            </p>
            {error ? (
                <p role="alert" className={cn(destructiveAlertClasses, "mt-4")}>
                    {error}
                </p>
            ) : null}
            <button
                type="button"
                disabled={pending}
                onClick={() => change(!stopped)}
                className={cn(
                    ctaClasses(stopped ? "secondary" : "primary"),
                    "mt-6 w-full sm:w-auto",
                )}
            >
                {stopped
                    ? pending
                        ? "Undoing…"
                        : "Undo"
                    : pending
                      ? "Stopping…"
                      : "Stop"}
            </button>
        </section>
    );
}
