"use client";

import { Button } from "@saroh/ui/button";
import { FailedState } from "@saroh/ui/data-state";
import { Label } from "@saroh/ui/label";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Skeleton } from "@saroh/ui/skeleton";
import { Switch } from "@saroh/ui/switch";
import { showError } from "@saroh/ui/toast";
import { useId, useState } from "react";

import { runAction } from "@/lib/api/run-action";
import { setCustomerConsentAction } from "@/lib/customer-workspace/actions";
import type {
    ConsentChannel,
    ConsentView,
} from "@/lib/customer-workspace/timeline";
import { consentSource, consentWords } from "@/lib/customer-workspace/timeline";
import {
    useCustomerConsents,
    useCustomerSave,
} from "@/lib/customers/use-customers";
import { formatDate } from "@/lib/format/datetime";
import { capitalise } from "@/lib/insights/compare-words";

/**
 * "How <name> hears from you" (WA14): WhatsApp's booking and payment
 * messages and its offers (only with the Messages module on), all emails
 * and, apart from them, offers by email, and the kinds of email they
 * stopped from a link (DEC-305). The team may record a yes or a no; a stop
 * the customer made themselves only they can undo, so its switch is off
 * and says why. With no phone number there is nothing to message: one line
 * says so, with Edit details to add it for whoever may edit them.
 */
export function ConsentPanel({
    contactId,
    firstName,
    timeZone,
    now,
    onAddPhone,
    whatsAppOn = false,
}: {
    contactId: string;
    firstName: string;
    timeZone: string;
    now: Date;
    /** Opens Edit details (`contact:write`); absent, the line has no action. */
    onAddPhone?: () => void;
    /** The Messages module is on; off, WhatsApp is never named. */
    whatsAppOn?: boolean;
}) {
    const read = useCustomerConsents({ customerId: contactId });
    const date = (iso: string) => formatDate(iso, timeZone, { now });
    const c = read.data;

    return (
        <aside
            aria-labelledby="consent-title"
            className="h-fit rounded-xl border border-border bg-card px-4 py-3.5"
        >
            <h2
                id="consent-title"
                className="mb-2.5 text-[14px] font-semibold text-foreground"
            >
                How {firstName} hears from you
            </h2>
            {c ? (
                <div className="flex flex-col gap-3.5">
                    {whatsAppOn ? (
                        <section>
                            <h3
                                data-ph-mask=""
                                className="text-[13px] font-medium text-foreground"
                            >
                                WhatsApp{c.phone ? ` · ${c.phone}` : ""}
                            </h3>
                            {c.phone ? (
                                <>
                                    <ConsentRow
                                        contactId={contactId}
                                        channel="WHATSAPP"
                                        label="Booking and payment messages"
                                        consent={c.channels.WHATSAPP}
                                        canChange={c.canChange}
                                        date={date}
                                    />
                                    <ConsentRow
                                        contactId={contactId}
                                        channel="WHATSAPP_MARKETING"
                                        label="Offers and news"
                                        consent={c.channels.WHATSAPP_MARKETING}
                                        canChange={c.canChange}
                                        date={date}
                                    />
                                </>
                            ) : (
                                <p className="mt-1.5 text-[12.5px] text-muted-foreground">
                                    Add a phone number to message them on
                                    WhatsApp.
                                    {onAddPhone ? (
                                        <Button
                                            variant="link"
                                            size="inline"
                                            type="button"
                                            onClick={onAddPhone}
                                            className="ml-1.5"
                                        >
                                            Add phone number
                                        </Button>
                                    ) : null}
                                </p>
                            )}
                        </section>
                    ) : null}
                    <section
                        className={
                            whatsAppOn ? "border-t border-border pt-3" : ""
                        }
                    >
                        <h3
                            data-ph-mask=""
                            className="text-[13px] font-medium text-foreground"
                        >
                            Email{c.email ? ` · ${c.email}` : ""}
                        </h3>
                        <ConsentRow
                            contactId={contactId}
                            channel="EMAIL"
                            label="All emails from you"
                            consent={c.channels.EMAIL}
                            canChange={c.canChange}
                            date={date}
                        />
                        {c.channels.EMAIL_MARKETING !== undefined ? (
                            <ConsentRow
                                contactId={contactId}
                                channel="EMAIL_MARKETING"
                                label="Offers and news"
                                consent={c.channels.EMAIL_MARKETING}
                                canChange={c.canChange}
                                stoppedAbove={
                                    c.channels.EMAIL?.status === "REVOKED"
                                }
                                date={date}
                            />
                        ) : null}
                        {c.emailStops.length > 0 ? (
                            <>
                                <ul className="m-0 mt-1.5 list-none p-0">
                                    {c.emailStops.map((s) => (
                                        <li
                                            key={s.kind}
                                            className="flex justify-between gap-2 py-1 text-[12.5px]"
                                        >
                                            <span className="text-foreground">
                                                {capitalise(s.emails)}
                                            </span>
                                            <span className="whitespace-nowrap text-muted-foreground">
                                                Stopped · {date(s.at)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                <p className="mt-1 text-[12px] text-muted-foreground">
                                    {firstName} stopped these from the
                                    email&apos;s link. Only they can turn them
                                    back on.
                                </p>
                            </>
                        ) : null}
                    </section>
                </div>
            ) : read.isError ? (
                <FailedState
                    size="inline"
                    title={couldntLoad("how they hear from you")}
                    onRetry={() => void read.refetch()}
                    retrying={read.isFetching}
                />
            ) : (
                <div
                    className="flex flex-col gap-2"
                    aria-label="Loading how they hear from you"
                >
                    <Skeleton className="h-10" />
                    <Skeleton className="h-10" />
                </div>
            )}
        </aside>
    );
}

function ConsentRow({
    contactId,
    channel,
    label,
    consent,
    canChange,
    stoppedAbove = false,
    date,
}: {
    contactId: string;
    channel: ConsentChannel;
    label: string;
    consent: ConsentView | null;
    canChange: boolean;
    /** All emails are stopped, offers with them: the row above says why. */
    stoppedAbove?: boolean;
    date: (iso: string) => string;
}) {
    const id = useId();
    const { orgId, saved } = useCustomerSave();
    const [busy, setBusy] = useState(false);
    // Emails go until someone stops them; offers only after a yes.
    const all = channel === "EMAIL";
    const stopped = consent?.status === "REVOKED";
    const on = all ? !stopped : consent?.status === "GRANTED";
    const why = [
        all
            ? "Off stops receipts, invoices, confirmations and reminders too."
            : null,
        stoppedAbove || (all && !stopped) ? null : consentSource(consent),
    ]
        .filter(Boolean)
        .join(" ");

    async function change(next: boolean) {
        const res = await runAction(
            () =>
                setCustomerConsentAction(
                    contactId,
                    channel,
                    next ? "GRANTED" : "REVOKED",
                    orgId,
                ),
            { setBusy },
        );
        if (!res) return;
        if (!res.ok) return showError(res.error);
        await saved();
    }

    return (
        <div className="mt-1.5">
            <div className="flex items-center gap-2">
                <Label
                    htmlFor={id}
                    className="flex-1 text-[12.5px] font-normal text-foreground"
                >
                    {label}
                </Label>
                <span className="whitespace-nowrap text-[12px] text-muted-foreground">
                    {all && !stopped ? "On" : consentWords(consent, date)}
                </span>
                {canChange ? (
                    <Switch
                        id={id}
                        size="sm"
                        checked={on}
                        disabled={busy || stoppedAbove || consent?.theirs}
                        aria-describedby={why ? `${id}-why` : undefined}
                        onCheckedChange={(v) => void change(v)}
                    />
                ) : null}
            </div>
            {why ? (
                <p
                    id={`${id}-why`}
                    className="text-[11.5px] text-muted-foreground"
                >
                    {why}
                </p>
            ) : null}
        </div>
    );
}
