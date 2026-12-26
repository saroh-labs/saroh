"use client";

import { Badge } from "@saroh/ui/badge";
import { FailedState, LoadingState } from "@saroh/ui/data-state";
import { EmptyState } from "@saroh/ui/empty-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { StatCard } from "@saroh/ui/stat-card";
import { useId } from "react";

import { ViewerDate } from "@/components/shared/dates/viewer-date";
import { SetupChecklist } from "@/components/shared/setup-checklist/setup-checklist";
import { emailsOn, firstRunSteps, reportsLine } from "@/lib/emails/overview";
import { sendWords } from "@/lib/emails/send-words";
import {
    useEmailList,
    useEmailOverview,
    useEmailSender,
} from "@/lib/emails/use-emails";
import { useOrgId } from "@/lib/query/org";

import { EmailServiceCard } from "./email-service-card";

/**
 * Emails › Overview (DEC-303, the area's first section): the first run's
 * steps (`firstRunSteps`) while any is left, whether emails go
 * out (the service and its address), the last 30 days in counts, the
 * latest bounces and failures, each opening its email, and how many
 * emails are on.
 */
export function EmailsOverviewScreen() {
    const list = useEmailList();
    const sender = useEmailSender();
    const overview = useEmailOverview();
    const problemsId = useId();
    const orgId = useOrgId();

    const connected = list.data?.provider.connected ?? false;
    const on = list.data ? emailsOn(list.data) : null;
    const line = overview.data
        ? reportsLine(connected, overview.data.reports, overview.data.counts)
        : null;

    return (
        <div className="flex min-w-0 max-w-3xl flex-col gap-5">
            {/* The first run's steps, for who can take them; once all are
                done, one quiet line, kept. */}
            {list.data?.canChange && overview.data ? (
                <SetupChecklist
                    name="emails"
                    title="Get your emails ready"
                    doneTitle="Your emails are ready."
                    rows={firstRunSteps(list.data, overview.data)}
                    foldKey={`emails:${orgId}`}
                />
            ) : null}
            <EmailServiceCard fromAddress={sender.data?.fromAddress ?? null} />

            <section className="flex flex-col gap-2">
                <h2 data-ph-unmask="" className="label">
                    Last 30 days
                </h2>
                {overview.isError && !overview.data ? (
                    <FailedState
                        data-ph-unmask=""
                        size="inline"
                        title={couldntLoad("the last 30 days")}
                        onRetry={() => void overview.refetch()}
                        retrying={overview.isFetching}
                    />
                ) : !overview.data ? (
                    <LoadingState rows={2} label="Loading the last 30 days" />
                ) : (
                    <>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                            <StatCard
                                label="Sent"
                                value={overview.data.counts.sent}
                            />
                            <StatCard
                                label="Delivered"
                                value={overview.data.counts.delivered}
                            />
                            <StatCard
                                label="Bounced"
                                value={overview.data.counts.bounced}
                            />
                            <StatCard
                                label="Failed"
                                value={overview.data.counts.failed}
                            />
                            <StatCard
                                label="Not sent"
                                value={overview.data.counts.notSent}
                                hint="Emails off for that customer"
                            />
                        </div>
                        {line ? (
                            <p
                                data-ph-unmask=""
                                className="text-sm text-muted-foreground"
                            >
                                {line}
                            </p>
                        ) : null}
                    </>
                )}
            </section>

            {overview.data ? (
                <section
                    aria-labelledby={problemsId}
                    className="flex flex-col gap-2"
                >
                    <h2 id={problemsId} data-ph-unmask="" className="label">
                        Latest problems
                    </h2>
                    {overview.data.problems.length === 0 ? (
                        <EmptyState
                            size="inline"
                            title="No bounces or failures in the last 30 days"
                        />
                    ) : (
                        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                            {overview.data.problems.map((p) => {
                                const words = sendWords(p.status);
                                return (
                                    <li
                                        key={p.id}
                                        className="flex flex-col gap-1 px-4 py-3"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span
                                                data-ph-mask=""
                                                className="min-w-0 truncate text-sm font-medium"
                                            >
                                                {p.to}
                                            </span>
                                            <Badge variant={words.variant}>
                                                {words.label}
                                            </Badge>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {p.email ? (
                                                <IntentLink
                                                    href={`/emails/${encodeURIComponent(p.email.key)}`}
                                                    className="font-medium text-foreground hover:underline"
                                                >
                                                    {p.message ?? p.email.label}
                                                </IntentLink>
                                            ) : (
                                                p.message
                                            )}
                                            {p.email || p.message
                                                ? " · "
                                                : null}
                                            <ViewerDate
                                                iso={p.at}
                                                variant="recent"
                                            />
                                        </p>
                                        {p.reason ? (
                                            <p
                                                data-ph-unmask=""
                                                className="text-xs text-muted-foreground"
                                            >
                                                {p.reason}
                                            </p>
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>
            ) : null}

            {on ? (
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    {`${on.on} of ${on.all} emails are on. `}
                    <IntentLink
                        href="/emails"
                        className="font-medium text-foreground hover:underline"
                    >
                        See all emails
                    </IntentLink>
                </p>
            ) : null}
        </div>
    );
}
