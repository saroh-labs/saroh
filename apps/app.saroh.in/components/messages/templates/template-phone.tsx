import { CornerUpLeft, ExternalLink, Phone } from "lucide-react";

import type { PreviewWords } from "@/lib/whatsapp-templates/form";

/**
 * A template as the customer sees it in WhatsApp (WA3): a phone with the
 * chat's bubble, its details filled with their examples. Drawn with the
 * app's tokens, so it reads in light and dark.
 */
export function TemplatePhone({
    words,
    caption,
}: {
    words: PreviewWords;
    caption?: string;
}) {
    return (
        <div className="flex flex-col gap-2">
            <div className="mx-auto w-full max-w-[300px] overflow-hidden rounded-[28px] border-8 border-foreground/90 bg-muted">
                <div className="flex items-center gap-2 border-b bg-card px-3 py-2.5 text-sm font-semibold">
                    <span
                        data-ph-unmask=""
                        aria-hidden
                        className="grid size-7 place-items-center rounded-full bg-primary text-xs text-primary-foreground"
                    >
                        B
                    </span>
                    Your business
                </div>
                <div className="min-h-[320px] px-2.5 pb-6 pt-3.5">
                    <div className="max-w-[250px] overflow-hidden rounded-[10px] rounded-tl-sm bg-card text-[13.5px] shadow-sm">
                        {words.header ? (
                            <p className="break-words px-2.5 pt-2 font-semibold">
                                {words.header}
                            </p>
                        ) : null}
                        <p className="whitespace-pre-wrap break-words px-2.5 py-2 leading-snug">
                            {words.body || (
                                <span
                                    data-ph-unmask=""
                                    className="text-muted-foreground"
                                >
                                    Your message shows here.
                                </span>
                            )}
                        </p>
                        {words.footer ? (
                            <p className="break-words px-2.5 pb-1.5 text-xs text-muted-foreground">
                                {words.footer}
                            </p>
                        ) : null}
                        {words.buttons.map((b, i) => (
                            <p
                                key={i}
                                className="flex items-center justify-center gap-1.5 border-t px-2 py-2 text-center text-[13px] font-semibold text-info-subtle-foreground"
                            >
                                {b.type === "URL" ? (
                                    <ExternalLink
                                        aria-hidden
                                        className="size-3.5"
                                    />
                                ) : b.type === "PHONE_NUMBER" ? (
                                    <Phone aria-hidden className="size-3.5" />
                                ) : (
                                    <CornerUpLeft
                                        aria-hidden
                                        className="size-3.5"
                                    />
                                )}
                                {b.text || "Button"}
                            </p>
                        ))}
                    </div>
                </div>
            </div>
            {caption ? (
                <p className="text-center text-xs text-muted-foreground">
                    {caption}
                </p>
            ) : null}
        </div>
    );
}
