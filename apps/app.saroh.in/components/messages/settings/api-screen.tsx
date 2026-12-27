"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { EmptyState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { ExternalLink } from "lucide-react";

import { EndpointStatus } from "@/components/settings/developers/webhooks";
import { useKeysScreen } from "@/lib/api-keys/use-api-keys";
import { addressLine, MESSAGE_EVENTS } from "@/lib/webhooks/events";
import { useWebhooksScreen } from "@/lib/webhooks/use-webhooks";

import { SettingsHead } from "./settings-head";

const SAMPLE = `POST /v1/messages
{
  "customerId": "…",
  "template": {
    "name": "class_reminder",
    "variables": { "1": "Meera", "2": "Morning flow" }
  }
}`;

/**
 * Messages › API and webhooks (DEC-306, WA6, U11): what the business's own
 * software can do with its WhatsApp number, and the way to the keys and
 * webhook addresses in Settings › API and AI apps, where they are made.
 * The counts show only to someone who may manage keys or addresses.
 */
export function ApiScreen({
    docs,
    mayKeys,
    mayHooks,
}: {
    docs: string;
    mayKeys: boolean;
    mayHooks: boolean;
}) {
    return (
        <div className="flex max-w-3xl flex-col gap-4">
            <SettingsHead
                title="API and webhooks"
                description="Send and listen from your own systems."
            />
            <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4">
                <h3 data-ph-unmask="" className="text-[15px] font-semibold">
                    Send from your own systems
                </h3>
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    An API key can send WhatsApp messages from your number:
                    approved templates to customers who said yes, and free text
                    within 24 hours of their last message. Every message shows
                    in your inbox like any other.
                </p>
                <pre
                    data-ph-unmask=""
                    className="overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-[12.5px] leading-relaxed"
                >
                    {SAMPLE}
                </pre>
                <div className="flex flex-wrap items-center gap-2">
                    {mayKeys ? <SendingKeys /> : null}
                    <span
                        data-ph-unmask=""
                        className="text-[12.5px] text-muted-foreground"
                    >
                        A key needs Messages: see and change.
                    </span>
                    <span className="hidden flex-1 sm:block" />
                    <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                        {mayKeys ? (
                            <Button asChild variant="outline" size="sm">
                                <IntentLink href="/settings/developers/keys">
                                    API keys
                                </IntentLink>
                            </Button>
                        ) : null}
                        <Button asChild variant="outline" size="sm">
                            <a
                                href={`${docs}/api/messages`}
                                target="_blank"
                                rel="noreferrer"
                            >
                                Read the docs
                                <ExternalLink
                                    aria-hidden
                                    className="size-3.5"
                                />
                            </a>
                        </Button>
                    </div>
                </div>
            </section>
            <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4">
                <h3 data-ph-unmask="" className="text-[15px] font-semibold">
                    Hear about messages
                </h3>
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    Saroh calls your address when a customer writes, and when a
                    message you sent is delivered, read or fails.
                </p>
                {mayHooks ? <ListeningAddresses /> : null}
                <div className="flex flex-wrap items-center gap-2">
                    <span
                        data-ph-unmask=""
                        className="text-[12.5px] text-muted-foreground"
                    >
                        Events: {MESSAGE_EVENTS.join(" · ")}
                    </span>
                    <span className="hidden flex-1 sm:block" />
                    {mayHooks ? (
                        <Button asChild variant="outline" size="sm">
                            <IntentLink href="/settings/developers/webhooks">
                                Webhook addresses
                            </IntentLink>
                        </Button>
                    ) : null}
                </div>
            </section>
        </div>
    );
}

/** How many working secret keys may send. Nothing while it loads or if it can't. */
function SendingKeys() {
    const keys = useKeysScreen();
    if (!keys.data) return null;
    const count = keys.data.keys.filter(
        (k) =>
            k.kind === "SECRET" &&
            !k.revokedAt &&
            k.madeBy.stillHere &&
            k.scope.includes("message:write"),
    ).length;
    return (
        <Badge variant={count > 0 ? "success" : "neutral"} size="sm">
            {count === 0
                ? "No key can send yet"
                : `${count} ${count === 1 ? "key" : "keys"} can send`}
        </Badge>
    );
}

/** The addresses that hear about messages, each with how it is doing. */
function ListeningAddresses() {
    const hooks = useWebhooksScreen();
    if (!hooks.data) return null;
    const listening = hooks.data.endpoints.filter((e) =>
        e.events.some((ev) => (MESSAGE_EVENTS as string[]).includes(ev)),
    );
    if (listening.length === 0) {
        return (
            <EmptyState
                data-ph-unmask=""
                size="inline"
                title="No address hears about messages yet"
            />
        );
    }
    return (
        <ul className="flex flex-col gap-2">
            {listening.map((e) => (
                <li
                    key={e.id}
                    className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-muted px-3 py-2"
                >
                    <span
                        data-ph-block=""
                        className="min-w-0 flex-1 truncate font-mono text-[13px]"
                    >
                        {e.name ?? addressLine(e.url)}
                    </span>
                    <EndpointStatus endpoint={e} />
                </li>
            ))}
        </ul>
    );
}
