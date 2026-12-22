"use client";

import { Button } from "@saroh/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@saroh/ui/dialog";
import { cn } from "@saroh/ui/lib/utils";
import { useLayoutEffect, useRef, useState } from "react";

/** The width every email is laid out for (`@saroh/email-blocks`). */
const EMAIL_WIDTH = 600;

/**
 * An email as the customer gets it: the renderer's HTML in a sandboxed
 * frame (no scripts, no same origin), so its styles stay inside and
 * nothing in it can act. The HTML is `@saroh/email-blocks`', which escapes
 * every word a business typed.
 */
export function EmailFramePreview({
    html,
    title,
    className,
}: {
    html: string;
    title: string;
    className?: string;
}) {
    return (
        <iframe
            title={title}
            sandbox=""
            srcDoc={html}
            className={cn("w-full border-0 bg-card", className)}
        />
    );
}

/**
 * The top of an email, as on the EMV-E one-email board: laid out at the
 * email's own 600px and shrunk to the card, so the logo, card and footer
 * keep their proportions on a phone (unshrunk, a 600px email in a 330px
 * frame drew its logo tile huge and cut the rest off). It fades out at the
 * bottom, and See full email opens the whole of it.
 */
export function EmailPeek({
    html,
    title,
    className,
}: {
    html: string;
    title: string;
    /** Give it a height: that much of the email shows. */
    className?: string;
}) {
    const box = useRef<HTMLDivElement>(null);
    const [fit, setFit] = useState({ scale: 1, height: 0 });
    const [open, setOpen] = useState(false);

    useLayoutEffect(() => {
        const el = box.current;
        if (!el) return;
        const measure = () =>
            setFit({
                scale: Math.min(1, el.clientWidth / EMAIL_WIDTH) || 1,
                height: el.clientHeight,
            });
        measure();
        const seen = new ResizeObserver(measure);
        seen.observe(el);
        return () => seen.disconnect();
    }, []);

    return (
        <div
            ref={box}
            className={cn(
                "relative overflow-hidden rounded-xl border border-border bg-card",
                className,
            )}
        >
            <iframe
                title={title}
                sandbox=""
                srcDoc={html}
                tabIndex={-1}
                className="pointer-events-none absolute left-0 top-0 origin-top-left border-0 bg-card"
                style={{
                    width: EMAIL_WIDTH,
                    height: fit.height / fit.scale,
                    transform: `scale(${fit.scale})`,
                }}
            />
            <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-card"
            />
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="absolute bottom-3 right-3 rounded-full shadow-sm"
                onClick={() => setOpen(true)}
            >
                See full email
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent size="lg" phone="full" className="gap-3">
                    <DialogHeader>
                        <DialogTitle>{title}</DialogTitle>
                    </DialogHeader>
                    <EmailFramePreview
                        html={html}
                        title={title}
                        className="h-[70dvh] rounded-lg border border-border"
                    />
                </DialogContent>
            </Dialog>
        </div>
    );
}
