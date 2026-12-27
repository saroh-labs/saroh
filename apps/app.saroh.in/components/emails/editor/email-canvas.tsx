"use client";

import type {
    EmailBrand,
    EmailDocument,
    EmailLook,
    Run,
} from "@saroh/email-blocks";
import { cn } from "@saroh/ui/lib/utils";
import { useSyncExternalStore } from "react";

import type { PreviewPart } from "@/lib/email-editor/preview";
import { partOf, previewHtml } from "@/lib/email-editor/preview";
import type { EmailDetailInfo } from "@/lib/email-editor/types";

import { CHIP } from "./runs-editor";
import type { Subject } from "./use-email-editor";

export const PREVIEW_WIDTH = { desk: 600, phone: 390 } as const;
export type PreviewWidth = keyof typeof PREVIEW_WIDTH;

const never = () => () => undefined;
/** The app's focus ring, for the outline drawn inside the email's own document. */
function useRing(): string {
    return useSyncExternalStore(
        never,
        () => {
            const v = getComputedStyle(document.documentElement)
                .getPropertyValue("--ring")
                .trim();
            return v ? `hsl(${v})` : "currentColor";
        },
        () => "currentColor",
    );
}

/** Words with their details as chips, read-only (the envelope's lines). */
export function RunsLine({
    runs,
    details,
}: {
    runs: readonly Run[];
    details: readonly EmailDetailInfo[];
}) {
    return (
        <>
            {runs.map((r, i) =>
                "detail" in r ? (
                    <span key={i} className={cn(CHIP, "mx-0.5")}>
                        {details.find((d) => d.key === r.detail)?.label ??
                            r.detail}
                    </span>
                ) : (
                    <span key={i}>{r.text}</span>
                ),
            )}
        </>
    );
}

/**
 * The middle of the editor (U12, EDA): From, Subject and Preview above the
 * email, and the email as `renderEmail` draws it for a send, with sample
 * details, at 600 or 390 wide.
 *
 * The email is in an iframe with `sandbox="allow-same-origin"` and no
 * `allow-scripts`: nothing in it can run, so it needs no message channel.
 * The editor's own document listens for clicks in the frame (same origin
 * is what lets it) and picks the block the click landed in; the blocks are
 * marked `data-block` by `previewHtml`. Links in it don't navigate.
 */
export function EmailCanvas({
    doc,
    look,
    brand,
    details,
    selected,
    onPick,
    width,
    from,
    phone,
    pickable,
    footer,
}: {
    doc: EmailDocument;
    look: EmailLook;
    brand: EmailBrand;
    details: readonly EmailDetailInfo[];
    selected: Subject | null;
    onPick: (subject: Subject) => void;
    width: PreviewWidth;
    /** "Prana Yoga Studio · replies to hello@…", when known. */
    from: string;
    /** A phone's screen: one Subject row. */
    phone: boolean;
    pickable: boolean;
    /** Why they got it, and a stop link (`previewFooter`). */
    footer?: { reason?: string; stopUrl?: string };
}) {
    const ring = useRing();
    const part: PreviewPart | null =
        selected?.kind === "block"
            ? selected
            : selected?.kind === "header" || selected?.kind === "footer"
              ? { kind: selected.kind }
              : null;
    const html = previewHtml({
        doc,
        look,
        brand,
        details: Object.fromEntries(details.map((d) => [d.key, d.sample])),
        selected: part,
        ring,
        pickable,
        footer,
    });

    const attach = (frame: HTMLIFrameElement) => {
        const inner = frame.contentDocument;
        if (!inner) return;
        frame.style.height = `${inner.documentElement.scrollHeight}px`;
        inner.addEventListener("click", (e) => {
            e.preventDefault();
            if (!pickable) return;
            const hit = partOf(e.target as Element | null);
            if (hit) onPick(hit);
        });
    };

    const row = (
        label: string,
        content: React.ReactNode,
        kind?: "subject" | "preview",
    ) => {
        const body = (
            <>
                <span className="w-16 shrink-0 text-xs font-semibold text-muted-foreground">
                    {label}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">
                    {content}
                </span>
            </>
        );
        const cls =
            "flex min-h-10 w-full items-center gap-3 border-b px-3 py-1.5 text-left last:border-b-0";
        return kind && pickable ? (
            <button
                type="button"
                aria-pressed={selected?.kind === kind}
                onClick={() => onPick({ kind })}
                className={cn(
                    cls,
                    "transition-colors duration-fast hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-pressed:bg-secondary",
                )}
            >
                {body}
            </button>
        ) : (
            <div className={cls}>{body}</div>
        );
    };

    return (
        <div
            className="mx-auto w-full"
            style={{ maxWidth: PREVIEW_WIDTH[width] }}
        >
            <div className="mb-4 overflow-hidden rounded-lg border bg-card">
                {phone ? null : row("From", from)}
                {row(
                    "Subject",
                    <RunsLine runs={doc.subject} details={details} />,
                    "subject",
                )}
                {phone
                    ? null
                    : row(
                          "Preview",
                          <RunsLine
                              runs={doc.preview ?? []}
                              details={details}
                          />,
                          "preview",
                      )}
            </div>
            <iframe
                // A new document each time the email changes; the frame
                // grows to it, and the canvas around it scrolls.
                title="The email, with sample details"
                sandbox="allow-same-origin"
                srcDoc={html}
                onLoad={(e) => attach(e.currentTarget)}
                className="block w-full rounded-lg border-0 bg-card"
                style={{ height: 600 }}
            />
        </div>
    );
}
