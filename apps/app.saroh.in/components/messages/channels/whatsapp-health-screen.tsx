"use client";

import { Button } from "@saroh/ui/button";
import { EmptyState, FailedState, LoadingState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Notice } from "@saroh/ui/notice";
import { StatCard } from "@saroh/ui/stat-card";

import { StatusBadge } from "@/components/shared/lists/status-badge";
import { count } from "@/lib/format/plural";
import { limitWords, qualityWords } from "@/lib/messages/channels";
import type { WhatsAppHealth } from "@/lib/messages/health";
import { daysSince, issueWords, managerHref } from "@/lib/messages/health";
import { useWhatsAppHealth } from "@/lib/messages/use-channels";

const CARD = "flex flex-col gap-4 rounded-lg border border-border bg-card p-5";

/**
 * Messages › WhatsApp › Health (DEC-306, WA15): the most urgent thing that
 * needs the business, with what stopped, what still works and one action;
 * then the four things Meta can take away (quality, the daily limit,
 * payment, the Business app) and the number.
 */
export function WhatsAppHealthScreen() {
    const health = useWhatsAppHealth();
    if (health.isError && !health.data) {
        return (
            <FailedState
                data-ph-unmask=""
                title={couldntLoad("your WhatsApp's health")}
                onRetry={() => void health.refetch()}
                retrying={health.isFetching}
            />
        );
    }
    if (!health.data) {
        return <LoadingState rows={3} label="Loading your WhatsApp's health" />;
    }
    const data = health.data;
    if (!data.connected) {
        return (
            <EmptyState
                data-ph-unmask=""
                title="WhatsApp isn't connected"
                description="Connect your number first. Its quality, daily limit and payment show here once it's in."
                action={
                    <Button asChild variant="brand">
                        <IntentLink href="/messages/channels/whatsapp">
                            Connect WhatsApp
                        </IntentLink>
                    </Button>
                }
            />
        );
    }
    return <Connected data={data} />;
}

function Connected({ data }: { data: WhatsAppHealth }) {
    const first = data.issues.at(0);
    const words = first ? issueWords(first, data.accountId) : null;
    const quality = qualityWords(data.quality);
    const was = qualityWords(data.previousQuality);
    const days = daysSince(data.appOpenedAt);
    return (
        <div className="flex min-w-0 flex-col gap-5">
            {words ? (
                <Notice
                    data-ph-unmask=""
                    tone={first?.kind === "disconnected" ? "error" : "warning"}
                    title={words.title}
                    action={
                        words.action && data.canManage ? (
                            <Button asChild size="sm" variant="outline">
                                {words.action.external ? (
                                    <a
                                        href={words.action.href}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        {words.action.label}
                                    </a>
                                ) : (
                                    <IntentLink href={words.action.href}>
                                        {words.action.label}
                                    </IntentLink>
                                )}
                            </Button>
                        ) : undefined
                    }
                >
                    {words.body}
                </Notice>
            ) : (
                <Notice data-ph-unmask="" tone="success" title="All good">
                    Nothing needs you on WhatsApp right now.
                </Notice>
            )}
            <div
                data-ph-unmask=""
                className="grid grid-cols-2 gap-3 lg:grid-cols-4"
            >
                <StatCard
                    label="Quality"
                    value={quality ?? "Not known yet"}
                    hint={
                        was && was !== quality
                            ? `Was ${was}`
                            : "Goes down when people block or report you"
                    }
                />
                <StatCard
                    label="New people a day"
                    value={
                        limitWords(data.messagingLimit)?.replace(
                            / new people a day$/,
                            "",
                        ) ?? "Not known yet"
                    }
                    hint="Rises after 7 good days"
                />
                <StatCard
                    label="Payment at Meta"
                    value={
                        data.payment === "OK"
                            ? "Card added"
                            : data.payment === "MISSING"
                              ? "No card"
                              : "Not known yet"
                    }
                    hint="Replies are free, templates are paid"
                />
                <StatCard
                    label="Business app"
                    value={
                        !data.coexistence
                            ? "Not used"
                            : days === null
                              ? "Not known yet"
                              : days === 0
                                ? "Opened today"
                                : `Opened ${count(days, "day")} ago`
                    }
                    hint={
                        data.coexistence
                            ? "Keep opening it every 14 days"
                            : "This number is for Saroh only"
                    }
                />
            </div>
            <section className={CARD} aria-label="Your WhatsApp number">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                        <p data-ph-unmask="" className="label">
                            Number
                        </p>
                        <p
                            data-ph-mask=""
                            className="font-heading text-lg font-semibold"
                        >
                            {data.address ?? "Your number"}
                        </p>
                        <p
                            data-ph-unmask=""
                            className="text-sm text-muted-foreground"
                        >
                            <span data-ph-mask="">{data.name}</span>
                            {data.name ? " · " : ""}
                            {data.coexistence
                                ? "Business app and Saroh"
                                : "Saroh only"}
                            {nameWords(data.nameDecision)}
                        </p>
                    </div>
                    {data.status === "ATTENTION" ? (
                        <StatusBadge tone="attention">Needs you</StatusBadge>
                    ) : (
                        <StatusBadge tone="ok">Connected</StatusBadge>
                    )}
                    <Button asChild size="sm" variant="outline">
                        <a
                            href={managerHref(data.accountId)}
                            target="_blank"
                            rel="noreferrer"
                        >
                            Manage on Meta
                        </a>
                    </Button>
                </div>
            </section>
            {data.issues.length > 1 ? (
                <section data-ph-unmask="" className={CARD}>
                    <h2 className="text-sm font-semibold">Also needs you</h2>
                    <ul className="flex flex-col divide-y divide-border text-sm">
                        {data.issues.slice(1).map((issue) => {
                            const w = issueWords(issue, data.accountId);
                            return (
                                <li key={issue.kind} className="py-2">
                                    <p className="font-medium">{w.title}</p>
                                    <p className="text-muted-foreground">
                                        {w.body}
                                    </p>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ) : null}
        </div>
    );
}

function nameWords(decision: string | null): string {
    switch (decision) {
        case "APPROVED":
            return " · display name approved";
        case "REJECTED":
            return " · display name not approved";
        case "PENDING":
        case "DEFERRED":
            return " · display name in review";
        default:
            return "";
    }
}
