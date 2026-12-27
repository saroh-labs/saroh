"use client";

import { Button } from "@saroh/ui/button";
import { FailedState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { OptionSelect } from "@saroh/ui/option-select";
import { Switch } from "@saroh/ui/switch";
import { ChevronLeft } from "lucide-react";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";

import { PageLoading } from "@/components/shared/page/page-loading";
import { allRows, mayFlip } from "@/lib/emails/list";
import { startingLook } from "@/lib/emails/look-form";
import {
    lookOnlyWords,
    previewMessage,
    subjectWithLabels,
} from "@/lib/emails/preview";
import {
    useEmailActions,
    useEmailDetail,
    useEmailList,
} from "@/lib/emails/use-emails";

import { EmailPeek } from "./email-frame-preview";
import { editorHref, ResetConfirm } from "./email-row-menu";
import { ConnectEmailService } from "./emails-header";
import { RecentSends } from "./recent-sends";
import { SendTestDialog } from "./send-test-dialog";
import { StoppedBy } from "./stopped-by";
import { SubjectLine } from "./subject-line";
import { useEmailSwitch } from "./use-email-switch";

/**
 * One email (EMV-E Detail, phone first; the desk's ⋯ holds the same):
 * how it looks, when it goes, its subject and wording, then Edit email,
 * Send a test (to me or a teammate) and Go back to Saroh's wording;
 * then its Recent sends (sign-in codes write none).
 */
export function EmailDetailScreen({
    emailKey,
    businessName,
}: {
    emailKey: string;
    businessName: string;
}) {
    const list = useEmailList();
    const detail = useEmailDetail(emailKey);
    const actions = useEmailActions();
    const [confirming, setConfirming] = useState(false);
    const [chosen, setChosen] = useState<string | null>(null);
    const [testing, setTesting] = useState(false);
    const switches = useEmailSwitch();

    const failed = list.isError || detail.isError;
    if (failed && !(list.data && detail.data)) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("this email")}
                onRetry={() => {
                    void list.refetch();
                    void detail.refetch();
                }}
                retrying={list.isFetching || detail.isFetching}
            />
        );
    }
    if (!list.data || !detail.data) {
        return (
            <PageLoading
                shape="panels"
                width="full"
                bare
                rows={2}
                label="Loading this email"
            />
        );
    }
    const row = allRows(list.data.groups).find((r) => r.key === emailKey);
    const messages = detail.data.messages;
    const message = messages.find((m) => m.key === chosen) ?? messages.at(0);
    if (!row || !message) notFound();
    const preview = previewMessage(
        detail.data,
        message,
        startingLook(detail.data.look),
        businessName,
    );
    const subject = subjectWithLabels(message);
    const canChange = list.data.canChange;
    const sends = row.switch
        ? switches.shownOn(row)
            ? "On"
            : "Off"
        : // Why it has no switch (DEC-305): the customer asked for it.
          "Always on · your customers need these";
    const ownWords = message.published !== null || message.draft !== null;

    const lookOnly = !message.editable;

    return (
        <div className="flex min-w-0 flex-col gap-5">
            {/* Phone: the board's bar, back on the left, the email's name in the middle. */}
            <div className="-mx-4 -mt-2 grid grid-cols-[84px_minmax(0,1fr)_84px] items-center border-b border-border px-2 pb-2 min-[760px]:hidden">
                <IntentLink
                    href="/emails"
                    className="inline-flex min-h-11 items-center gap-1 justify-self-start rounded-md px-1 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <ChevronLeft aria-hidden className="size-4" />
                    Emails
                </IntentLink>
                <h2 className="truncate text-center text-[15px] font-semibold">
                    {row.label}
                </h2>
                <span />
            </div>
            <div className="hidden flex-col gap-1 min-[760px]:flex">
                <IntentLink
                    href="/emails"
                    className="-ml-1 inline-flex min-h-9 items-center gap-1 self-start rounded-md px-1 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <ChevronLeft aria-hidden className="size-4" />
                    Emails
                </IntentLink>
                <h2 className="text-lg font-semibold">{row.label}</h2>
            </div>
            {messages.length > 1 ? (
                <OptionSelect
                    aria-label="Which email"
                    value={message.key}
                    onValueChange={setChosen}
                    options={messages.map((m) => ({
                        value: m.key,
                        label: m.label,
                    }))}
                    className="w-full sm:w-auto sm:self-start"
                />
            ) : null}
            {/* Desk (derived from the phone board): the email on the left, its facts and actions beside it. */}
            <div className="grid min-w-0 items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,380px)] min-[1100px]:gap-6">
                {preview ? (
                    <EmailPeek
                        html={preview.html}
                        title={`${message.label}, as your customer gets it`}
                        className="h-[300px] min-[760px]:h-[440px]"
                    />
                ) : (
                    <span />
                )}
                <div className="flex min-w-0 flex-col gap-4">
                    <dl className="divide-y divide-border overflow-hidden rounded-xl bg-card text-sm">
                        <Fact term="Sends">
                            {/* Switched here too, as in the list: no trip back to it. */}
                            <span className="flex items-center justify-between gap-3">
                                {row.sentBy === "saroh"
                                    ? `${sends} · sent by Saroh`
                                    : sends}
                                {row.switch && canChange ? (
                                    <Switch
                                        aria-label={`${row.label} on`}
                                        checked={switches.shownOn(row)}
                                        disabled={
                                            !mayFlip(row, canChange) ||
                                            switches.saving(row)
                                        }
                                        onCheckedChange={(on) =>
                                            void switches.flip(row, on)
                                        }
                                    />
                                ) : null}
                            </span>
                        </Fact>
                        <Fact term="Goes when">{row.goesWhen}</Fact>
                        {detail.data.stopped != null ? (
                            <Fact term="Stopped">
                                <StoppedBy
                                    emailKey={row.key}
                                    count={detail.data.stopped}
                                />
                            </Fact>
                        ) : null}
                        {subject ? (
                            <Fact term="Subject">
                                <SubjectLine parts={subject} />
                            </Fact>
                        ) : null}
                        <Fact term="Wording">
                            {message.published !== null
                                ? [
                                      "Yours",
                                      row.lastEditedBy &&
                                          `changed by ${row.lastEditedBy}`,
                                  ]
                                      .filter(Boolean)
                                      .join(" · ")
                                : "Saroh's"}
                        </Fact>
                    </dl>
                    {lookOnly ? (
                        // Words that can't change yet: why, and where its look is set.
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <p
                                data-ph-unmask=""
                                className="text-sm text-muted-foreground"
                            >
                                {lookOnlyWords(message.key)}{" "}
                                <IntentLink
                                    href="/emails/look"
                                    className="font-medium text-foreground underline underline-offset-2 hover:no-underline"
                                >
                                    Look and colours
                                </IntentLink>
                            </p>
                            {message.key === "SIGN_IN_CODE" && canChange ? (
                                <ConnectEmailService />
                            ) : null}
                        </div>
                    ) : null}
                    <div className="flex flex-col gap-2">
                        {lookOnly ? (
                            <Button disabled>Edit email</Button>
                        ) : (
                            <Button asChild>
                                <IntentLink
                                    href={`${editorHref(row.key)}?message=${encodeURIComponent(message.key)}`}
                                >
                                    Edit email
                                </IntentLink>
                            </Button>
                        )}
                        {canChange && !lookOnly ? (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={actions.busy !== null}
                                aria-busy={
                                    actions.busy === `test:${row.key}` ||
                                    undefined
                                }
                                onClick={() => setTesting(true)}
                            >
                                Send a test
                            </Button>
                        ) : null}
                        {canChange && !lookOnly && ownWords ? (
                            <Button
                                type="button"
                                variant="link"
                                className="text-destructive underline underline-offset-2"
                                onClick={() => setConfirming(true)}
                            >
                                Go back to Saroh&apos;s wording
                            </Button>
                        ) : null}
                    </div>
                </div>
            </div>
            {row.key !== "SIGN_IN_CODE" ? (
                <RecentSends
                    emailKey={row.key}
                    switchedOff={row.switch ? !row.switch.on : false}
                    connected={list.data.provider.connected}
                />
            ) : null}
            <ResetConfirm
                label={message.label}
                open={confirming}
                onOpenChange={setConfirming}
                onConfirm={() => actions.reset(row.key, message.key)}
            />
            {canChange && !lookOnly ? (
                <SendTestDialog
                    open={testing}
                    onOpenChange={setTesting}
                    onSend={(to) => actions.sendTest(row.key, message.key, to)}
                />
            ) : null}
        </div>
    );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
    return (
        <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 px-4 py-3.5">
            <dt className="text-muted-foreground">{term}</dt>
            <dd>{children}</dd>
        </div>
    );
}
