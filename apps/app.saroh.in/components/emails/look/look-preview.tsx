"use client";

import type { EmailLook } from "@saroh/email-blocks";
import { IconButton } from "@saroh/ui/icon-button";
import { Skeleton } from "@saroh/ui/skeleton";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { LOOK_ONLY, previewMessage } from "@/lib/emails/preview";
import type { EmailDetail } from "@/lib/emails/queries";

import { EmailFramePreview } from "../email-frame-preview";

/**
 * The Look page's preview (EMM4): one email at a time in the look being
 * edited, rendered by the same package the sends use, so the preview is
 * the email. The arrows step through every email.
 */
export function LookPreview({
    detail,
    look,
    businessName,
    at,
    of,
    onStep,
}: {
    detail: EmailDetail | undefined;
    look: EmailLook;
    businessName: string;
    at: number;
    of: number;
    onStep: (by: -1 | 1) => void;
}) {
    const message = detail?.messages.at(0);
    const shown =
        detail && message
            ? previewMessage(detail, message, look, businessName)
            : null;
    return (
        <section
            aria-label="Preview"
            className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card"
        >
            <div className="flex items-center gap-2 border-b border-border px-3 py-2">
                <IconButton
                    label="Previous email"
                    icon={<ChevronLeft />}
                    variant="outline"
                    disabled={of < 2}
                    onClick={() => onStep(-1)}
                />
                <div className="min-w-0 flex-1 text-center">
                    <p className="truncate text-sm font-semibold">
                        {detail?.label ?? " "}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {of > 0
                            ? `${at + 1} of ${of} · every email takes this look`
                            : "Every email takes this look"}
                    </p>
                </div>
                <IconButton
                    label="Next email"
                    icon={<ChevronRight />}
                    variant="outline"
                    disabled={of < 2}
                    onClick={() => onStep(1)}
                />
            </div>
            {shown ? (
                <>
                    <p className="truncate border-b border-border px-4 py-2 text-xs">
                        <span data-ph-unmask="" className="font-semibold">
                            Subject{" "}
                        </span>
                        {shown.subject}
                    </p>
                    <EmailFramePreview
                        html={shown.html}
                        title={`${detail?.label ?? "Email"}, in this look`}
                        className="h-[640px]"
                    />
                    {message && !message.editable ? (
                        <p
                            data-ph-unmask=""
                            className="border-t border-border px-4 py-2 text-xs text-muted-foreground"
                        >
                            {LOOK_ONLY}
                        </p>
                    ) : null}
                </>
            ) : message ? (
                <p
                    data-ph-unmask=""
                    className="p-4 text-sm text-muted-foreground"
                >
                    {LOOK_ONLY}
                </p>
            ) : (
                <div role="status" aria-busy="true" className="p-4">
                    <span data-ph-unmask="" className="sr-only">
                        Loading the preview
                    </span>
                    <Skeleton aria-hidden className="h-[600px] w-full" />
                </div>
            )}
        </section>
    );
}
