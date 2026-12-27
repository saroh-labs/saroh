"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { cn } from "@saroh/ui/lib/utils";
import { Switch } from "@saroh/ui/switch";
import { showError, showSuccess } from "@saroh/ui/toast";
import { useState } from "react";

import { LibrarySheet } from "@/components/messages/templates/library-sheet";
import { PageLoading } from "@/components/shared/page/page-loading";
import { runAction } from "@/lib/api/run-action";
import type {
    AutomaticRow,
    AutomaticView,
} from "@/lib/messages-automatic/queries";
import {
    useAutomatic,
    useAutomaticSaved,
} from "@/lib/messages-automatic/use-automatic";
import { saveAutomatic, sendSuggested } from "@/lib/messages/automatic-actions";
import { useOrgId } from "@/lib/query/org";
import { humanName, statusWords } from "@/lib/whatsapp-templates/form";

import { TemplateSheet } from "./template-sheet";

/**
 * Messages › Automatic messages (WA5, DEC-306): the emails a business's
 * customers get, each with a WhatsApp switch beside its email one. Email
 * is set in Emails (read here); WhatsApp goes with an approved utility
 * template, only to customers with a number who said yes to it.
 */
export function AutomaticScreen() {
    const q = useAutomatic();
    if (q.data) return <AutomaticBody view={q.data} />;
    if (q.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your automatic messages")}
                onRetry={() => void q.refetch()}
                retrying={q.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="rows"
            width="full"
            bare
            rows={8}
            label="Loading your automatic messages"
        />
    );
}

function AutomaticBody({ view }: { view: AutomaticView }) {
    const orgId = useOrgId();
    const saved = useAutomaticSaved();
    const [picking, setPicking] = useState<AutomaticRow | null>(null);
    const [library, setLibrary] = useState(false);
    const [busy, setBusy] = useState<string | null>(null);

    if (!view.channel) {
        return (
            <EmptyState
                data-ph-unmask=""
                size="panel"
                title="Connect WhatsApp first"
                description="Booking, order and payment updates can also go on WhatsApp once your number is connected."
                action={
                    <Button asChild>
                        <IntentLink href="/messages/channels/whatsapp">
                            Connect WhatsApp
                        </IntentLink>
                    </Button>
                }
            />
        );
    }

    async function flip(row: AutomaticRow, on: boolean) {
        // First time on with Saroh's own template (DEC-314): sent to Meta,
        // and it goes once approved.
        if (on && !row.whatsapp && row.suggested) {
            const res = await runAction(() => sendSuggested(row.key, orgId), {
                setBusy: (b) => setBusy(b ? row.key : null),
            });
            if (!res) return;
            if (!res.ok) return showError(res.error);
            showSuccess(
                "Sent to Meta for approval. Usually minutes, at most a day.",
            );
            await saved();
            return;
        }
        // First time on: choose its template.
        if (on && !row.whatsapp) {
            if (view.templates.length === 0) return setLibrary(true);
            return setPicking(row);
        }
        const res = await runAction(
            () => saveAutomatic(row.key, { enabled: on }, orgId),
            { setBusy: (b) => setBusy(b ? row.key : null) },
        );
        if (!res) return;
        if (!res.ok) return showError(res.error);
        await saved();
    }

    const waSwitch = (row: AutomaticRow, size: "sm" | "default") => (
        <Switch
            size={size}
            aria-label={`${row.label} on WhatsApp`}
            checked={row.whatsapp?.enabled ?? false}
            disabled={!view.canChange || busy === row.key}
            onCheckedChange={(on) => void flip(row, on)}
        />
    );

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <p
                data-ph-unmask=""
                className="max-w-prose text-sm text-muted-foreground"
            >
                The same automatic messages as your emails, also on WhatsApp.
                Each uses an approved utility template. A customer gets WhatsApp
                only if they have a number and said yes to it.
            </p>
            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                {view.email.connected
                    ? "Email: sending through your email service · "
                    : "Email: no email service connected · "}
                <IntentLink href="/emails" className="underline">
                    Edit words in Emails
                </IntentLink>
            </p>

            {view.templates.length === 0 ? (
                <EmptyState
                    data-ph-unmask=""
                    size="inline"
                    title="No approved utility template yet"
                    description="Use one of Meta's ready-made ones for bookings, orders and payments: they're approved in minutes."
                    action={
                        view.canChange ? (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setLibrary(true)}
                            >
                                Ready-made by Meta
                            </Button>
                        ) : undefined
                    }
                />
            ) : null}

            {view.groups.map((g) => (
                <section
                    key={g.label}
                    aria-label={g.label}
                    className="overflow-hidden rounded-lg border border-border bg-card"
                >
                    <h2 className="bg-muted px-4 py-3 text-sm font-semibold">
                        {g.label}
                    </h2>
                    <ul className="divide-y divide-border">
                        {g.rows.map((row) => (
                            <li
                                key={row.key}
                                data-automatic-row={row.key}
                                className="flex min-h-12 flex-wrap items-center gap-3 px-4 py-3 min-[760px]:grid min-[760px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)]"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="font-semibold">{row.label}</p>
                                    <p className="text-xs text-muted-foreground min-[760px]:hidden">
                                        {emailWords(row)}
                                        {row.whatsapp?.enabled
                                            ? " · WhatsApp"
                                            : ""}
                                    </p>
                                </div>
                                <span className="hidden text-sm min-[760px]:block">
                                    <IntentLink
                                        href={`/emails/${encodeURIComponent(row.key)}`}
                                        className="text-muted-foreground hover:underline"
                                    >
                                        {emailWords(row)}
                                    </IntentLink>
                                </span>
                                <span className="flex items-center gap-2">
                                    {waSwitch(row, "sm")}
                                    <span
                                        data-ph-unmask=""
                                        className="hidden text-xs text-muted-foreground min-[760px]:inline"
                                    >
                                        WhatsApp
                                    </span>
                                </span>
                                {/* On a phone, the chosen template and Change
                                    under the row, once WhatsApp is on. */}
                                {row.suggested && !row.whatsapp ? (
                                    <p
                                        data-ph-unmask=""
                                        className="min-w-0 basis-full text-xs text-muted-foreground min-[760px]:col-span-4"
                                    >
                                        WhatsApp: {row.suggested.name}. &ldquo;
                                        {row.suggested.body}&rdquo;
                                        {row.suggested.replies.length > 0
                                            ? ` Replies: ${row.suggested.replies.join(" · ")}.`
                                            : ""}
                                    </p>
                                ) : null}
                                <span
                                    className={cn(
                                        "min-w-0 basis-full min-[760px]:block min-[760px]:basis-auto",
                                        !row.whatsapp?.enabled && "hidden",
                                    )}
                                >
                                    <TemplateCell
                                        row={row}
                                        canChange={
                                            view.canChange &&
                                            view.templates.length > 0
                                        }
                                        onChange={() => setPicking(row)}
                                    />
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}

            {picking ? (
                <TemplateSheet
                    row={picking}
                    templates={view.templates}
                    onClose={() => setPicking(null)}
                />
            ) : null}
            {view.canChange ? (
                <LibrarySheet
                    open={library}
                    onClose={() => setLibrary(false)}
                />
            ) : null}
        </div>
    );
}

const emailWords = (row: AutomaticRow) =>
    row.email.alwaysOn
        ? "Email · always"
        : row.email.on
          ? "Email on"
          : "Email off";

/** The chosen template and Meta's state, or how to get one. */
function TemplateCell({
    row,
    canChange,
    onChange,
}: {
    row: AutomaticRow;
    canChange: boolean;
    onChange: () => void;
}) {
    const t = row.whatsapp?.template;
    if (!t || !row.whatsapp?.enabled) {
        return (
            <span data-ph-unmask="" className="text-xs text-muted-foreground">
                Turn on to pick a template
            </span>
        );
    }
    const paused = t.pausedUntil && new Date(t.pausedUntil) > new Date();
    const status = paused
        ? { label: "Paused by Meta", tone: "warning" as const }
        : statusWords(t.status);
    return (
        <span className="flex min-w-0 items-center gap-2">
            <Badge variant={status.tone} size="sm" dot>
                <span className="truncate">
                    {humanName(t.name)} · {status.label.toLowerCase()}
                </span>
            </Badge>
            {canChange ? (
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onChange}
                >
                    Change
                </Button>
            ) : null}
        </span>
    );
}
