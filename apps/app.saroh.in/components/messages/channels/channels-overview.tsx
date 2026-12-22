"use client";

import { Button } from "@saroh/ui/button";
import { FailedState, LoadingState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import type { ReactNode } from "react";

import type { StatusTone } from "@/components/shared/lists/status-badge";
import { StatusBadge } from "@/components/shared/lists/status-badge";
import { limitWords, qualityWords } from "@/lib/messages/channels";
import { useMessagesChannels } from "@/lib/messages/use-channels";

/**
 * Messages › Channels (DEC-306, WA10): every way customers reach the
 * business, each with its state in one word and what to do. WhatsApp
 * today; Website chat while its release switch is on (`webchat` not null).
 */
export function ChannelsOverview() {
    const channels = useMessagesChannels();

    if (channels.isError && !channels.data) {
        return (
            <FailedState
                data-ph-unmask=""
                title={couldntLoad("your channels")}
                onRetry={() => void channels.refetch()}
                retrying={channels.isFetching}
            />
        );
    }
    if (!channels.data) {
        return <LoadingState rows={2} label="Loading your channels" />;
    }

    const wa = channels.data.whatsapp;
    const chat = channels.data.webchat;
    const quality = qualityWords(wa?.quality ?? null);
    const limit = limitWords(wa?.messagingLimit ?? null);
    return (
        <ul className="flex max-w-3xl flex-col gap-3" aria-label="Channels">
            <ChannelRow
                name="WhatsApp"
                detail={
                    wa
                        ? [
                              wa.address,
                              wa.coexistence
                                  ? "Business app and Saroh"
                                  : "Saroh only",
                          ]
                              .filter(Boolean)
                              .join(" · ")
                        : "Your business's own WhatsApp number."
                }
                state={
                    wa
                        ? wa.status === "ATTENTION"
                            ? { tone: "attention", words: "Needs you" }
                            : { tone: "ok", words: "Connected" }
                        : { tone: "off", words: "Not connected" }
                }
                facts={
                    wa
                        ? [
                              ...(quality ? [["Quality", quality]] : []),
                              ...(limit ? [["Today", limit]] : []),
                          ]
                        : []
                }
                action={
                    <Button asChild size="sm" variant="outline">
                        <IntentLink href="/messages/channels/whatsapp">
                            {wa ? "Settings" : "Connect"}
                        </IntentLink>
                    </Button>
                }
            />
            {chat ? (
                <ChannelRow
                    name="Website chat"
                    detail="A chat button on your website. Its messages land in the same inbox."
                    state={
                        chat.on
                            ? { tone: "ok", words: "On" }
                            : { tone: "off", words: "Off" }
                    }
                    facts={[]}
                    action={
                        <Button asChild size="sm" variant="outline">
                            <IntentLink href="/messages/channels/chat">
                                {chat.on ? "Settings" : "Turn on"}
                            </IntentLink>
                        </Button>
                    }
                />
            ) : null}
        </ul>
    );
}

function ChannelRow({
    name,
    detail,
    state,
    facts,
    action,
}: {
    name: string;
    detail: string;
    state: { tone: StatusTone; words: string };
    facts: (string | null)[][];
    action: ReactNode;
}) {
    return (
        <li className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        {name}
                        <StatusBadge tone={state.tone}>
                            {state.words}
                        </StatusBadge>
                    </p>
                    <p
                        data-ph-mask=""
                        className="text-sm text-muted-foreground"
                    >
                        {detail}
                    </p>
                </div>
                {action}
            </div>
            {facts.length > 0 ? (
                <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                    {facts.map(([k, v]) => (
                        <div key={k} className="flex gap-1.5">
                            <dt className="text-muted-foreground">{k}</dt>
                            <dd className="font-medium">{v}</dd>
                        </div>
                    ))}
                </dl>
            ) : null}
        </li>
    );
}
