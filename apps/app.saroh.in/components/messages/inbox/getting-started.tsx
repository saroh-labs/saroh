"use client";

import { Button } from "@saroh/ui/button";
import { IntentLink } from "@saroh/ui/intent-link";
import { cn } from "@saroh/ui/lib/utils";
import { CircleCheck } from "lucide-react";

import { useTemplateList } from "@/lib/whatsapp-templates/use-templates";

interface Step {
    title: string;
    body: string;
    href: string;
    action: string;
    done?: boolean;
}

/**
 * The inbox before any chat (DEC-306): the path from nothing to a first
 * message, so a new business never lands on an empty list with no way on.
 * Connect the number, get a template approved, ask customers to say yes,
 * then booking and order updates. Connected and an approved template are
 * ticked from what Saroh knows; the rest stay links.
 */
export function GettingStarted({ connected }: { connected: boolean }) {
    const templates = useTemplateList();
    const approved =
        templates.data?.templates.some((t) => t.status === "APPROVED") ?? false;
    const steps: Step[] = [
        {
            title: "Connect your WhatsApp number",
            body: "Keep the WhatsApp Business app on it, or use a number only for Saroh.",
            href: "/messages/channels/whatsapp",
            action: connected ? "Settings" : "Connect WhatsApp",
            done: connected,
        },
        {
            title: "Get a template approved",
            body: "WhatsApp asks for one to start a chat or send updates. Meta usually answers within a day.",
            href: "/messages/templates",
            action: "Templates",
            done: approved,
        },
        {
            title: "Ask customers to say yes",
            body: "Share your chat link or QR code. Only customers who said yes get messages from you.",
            href: "/messages/settings/opt-in",
            action: "Opt-in and QR",
        },
        {
            title: "Send booking and order updates",
            body: "Turn on the ones you want on WhatsApp, beside email.",
            href: "/messages/automatic",
            action: "Automatic messages",
        },
    ];
    return (
        <section
            aria-labelledby="messages-start"
            className="flex max-w-3xl flex-col gap-4 rounded-lg border border-border bg-card p-5"
        >
            <div data-ph-unmask="">
                <h2 id="messages-start" className="text-lg font-semibold">
                    {connected
                        ? "Getting set up"
                        : "Answer your customers on WhatsApp"}
                </h2>
                <p className="text-sm text-muted-foreground">
                    Messages customers send to your WhatsApp number show here,
                    for your whole team to answer. To get going:
                </p>
            </div>
            <ol className="flex flex-col divide-y divide-border">
                {steps.map((s, i) => (
                    <li
                        key={s.title}
                        className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                    >
                        <span
                            aria-hidden
                            className={cn(
                                "grid size-7 shrink-0 place-items-center rounded-full border text-[12.5px] font-semibold",
                                s.done
                                    ? "border-transparent text-success"
                                    : "border-border text-muted-foreground",
                            )}
                        >
                            {s.done ? (
                                <CircleCheck className="size-5" />
                            ) : (
                                i + 1
                            )}
                        </span>
                        <div data-ph-unmask="" className="min-w-[13rem] flex-1">
                            <p className="text-sm font-semibold">
                                {s.title}
                                {s.done ? (
                                    <span className="sr-only"> (done)</span>
                                ) : null}
                            </p>
                            <p className="text-[12.5px] text-muted-foreground">
                                {s.body}
                            </p>
                        </div>
                        <Button
                            asChild
                            size="sm"
                            variant={
                                !s.done && steps.findIndex((x) => !x.done) === i
                                    ? "default"
                                    : "outline"
                            }
                        >
                            <IntentLink href={s.href}>{s.action}</IntentLink>
                        </Button>
                    </li>
                ))}
            </ol>
        </section>
    );
}
