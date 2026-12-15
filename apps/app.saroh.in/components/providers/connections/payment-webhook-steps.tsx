"use client";

import { Button } from "@saroh/ui/button";
import { Input } from "@saroh/ui/input";
import { Label } from "@saroh/ui/label";
import { ExternalLink, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useId, useState } from "react";

import { PROFILE } from "@/lib/edition";
import { providerName } from "@/lib/payments/providers";
import { dashboardFor } from "@/lib/providers/rows";
import type {
    PaymentProviderName,
    PaymentWebhookSetup,
} from "@/lib/providers/service";
import {
    generateWebhookSecret,
    STRIPE_API_VERSION,
    WEBHOOK_PLACE,
} from "@/lib/providers/webhook";
import { CopyButton } from "@saroh/ui/copy-button";
import { FailedRead } from "@saroh/ui/failed-read";
import { Textarea } from "@saroh/ui/textarea";

/*
 * The payment setup dialog's webhook steps (DEC-063): tell the provider
 * where to send payment updates, and — for Razorpay — the signing secret
 * both sides share. Without them a customer can pay and the order never
 * hears about it.
 */

/** A step's heading, numbered where the sheet shows several at once. */
export function StepHeading({
    n,
    id,
    children,
}: {
    n?: number;
    id: string;
    children: React.ReactNode;
}) {
    return (
        <h3
            id={id}
            className="flex items-center gap-2 text-[13.5px] font-semibold"
        >
            {n === undefined ? null : (
                <span
                    aria-hidden
                    className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-foreground"
                >
                    {n}
                </span>
            )}
            {children}
        </h3>
    );
}

/**
 * A secret's field: dots until Show is pressed, then the whole value on as
 * many lines as it needs, so what was pasted can be checked before it is
 * sealed. `children` are the buttons beside Show (Generate, Copy).
 */
export function SecretInput({
    id,
    value,
    onChange,
    shown,
    onShown,
    thing,
    children,
    ...field
}: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    shown: boolean;
    onShown: (shown: boolean) => void;
    /** What it is, for the button's name: "key secret". */
    thing: string;
    children?: React.ReactNode;
    required?: boolean;
    "aria-required"?: boolean;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
}) {
    const Icon = shown ? EyeOff : Eye;
    return (
        <div className="grid min-w-0 gap-1.5">
            {shown ? (
                <Textarea
                    id={id}
                    rows={2}
                    autoComplete="off"
                    spellCheck={false}
                    value={value}
                    className="min-h-0 resize-none break-all font-mono [field-sizing:content]"
                    // One line of text, drawn on several.
                    onChange={(e) =>
                        onChange(e.target.value.replace(/\n/g, ""))
                    }
                    {...field}
                />
            ) : (
                <Input
                    id={id}
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={value}
                    className="font-mono"
                    onChange={(e) => onChange(e.target.value)}
                    {...field}
                />
            )}
            <div className="flex flex-wrap items-center gap-1.5">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="cursor-pointer"
                    aria-pressed={shown}
                    aria-label={`${shown ? "Hide" : "Show"} ${thing}`}
                    onClick={() => onShown(!shown)}
                >
                    <Icon aria-hidden className="size-4" />
                    {shown ? "Hide" : "Show"}
                </Button>
                {children}
            </div>
        </div>
    );
}

const STEP_NUMBER =
    "flex size-[22px] shrink-0 items-center justify-center rounded-full border border-border-strong text-[12px] font-semibold text-muted-foreground";

/**
 * The address to add in the provider's dashboard, as the three small jobs
 * done there: open its webhook form, paste the address, tick the events.
 * The address is the API's (`setup`) and shows in full; when it couldn't be
 * read, the step says so rather than show a guess.
 */
export function WebhookAddressStep({
    n,
    provider,
    setup,
    testMode,
}: {
    /** Its number, where the sheet shows several steps at once. */
    n?: number;
    provider: PaymentProviderName;
    setup: PaymentWebhookSetup | null;
    testMode: boolean;
}) {
    const name = providerName(provider);
    const headingId = useId();
    const urlId = useId();
    const url = setup?.url ?? null;
    const dashboard = dashboardFor(provider);
    return (
        <section aria-labelledby={headingId} className="grid gap-2.5">
            <StepHeading n={n} id={headingId}>
                Tell {name} where to send payment updates
            </StepHeading>
            {testMode ? (
                <p className="rounded-[10px] bg-muted px-3 py-2 text-[12px] leading-[1.45] text-foreground">
                    Test mode: use {name}&apos;s test dashboard for the webhook
                    too.
                </p>
            ) : null}
            {setup && url ? (
                <ol className="grid gap-3.5">
                    <li className="flex gap-2.5">
                        <span aria-hidden className={STEP_NUMBER}>
                            1
                        </span>
                        <div className="grid min-w-0 gap-1">
                            <p
                                data-ph-unmask=""
                                className="text-[13.5px] font-semibold"
                            >
                                Open the webhook form
                            </p>
                            <p className="text-pretty text-[12.5px] leading-[1.45] text-muted-foreground">
                                In {name}:{" "}
                                <span className="font-medium text-foreground">
                                    {WEBHOOK_PLACE[provider]}
                                </span>
                                .
                                {dashboard ? (
                                    <>
                                        {" "}
                                        <a
                                            href={dashboard}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2 hover:text-muted-foreground active:text-foreground"
                                        >
                                            Open {name}
                                            <ExternalLink
                                                aria-hidden
                                                className="size-3.5"
                                            />
                                            <span
                                                data-ph-unmask=""
                                                className="sr-only"
                                            >
                                                (opens in a new tab)
                                            </span>
                                        </a>
                                    </>
                                ) : null}
                            </p>
                        </div>
                    </li>
                    <li className="flex gap-2.5">
                        <span aria-hidden className={STEP_NUMBER}>
                            2
                        </span>
                        <div className="grid min-w-0 flex-1 gap-1.5">
                            <p
                                id={urlId}
                                data-ph-unmask=""
                                className="text-[13.5px] font-semibold"
                            >
                                Paste this address
                            </p>
                            <code
                                aria-labelledby={urlId}
                                data-webhook-url=""
                                className="block select-all break-all rounded-md border border-border bg-muted px-2.5 py-2 font-mono text-[12.5px] leading-normal text-foreground"
                            >
                                {url}
                            </code>
                            <CopyButton
                                value={url}
                                label="Copy address"
                                thing="webhook URL"
                                aria-label="Copy webhook URL"
                                className="w-fit"
                            />
                            {provider === "STRIPE" ? (
                                <p className="text-[12.5px] leading-[1.45] text-muted-foreground">
                                    Choose API version{" "}
                                    <code className="font-mono text-foreground">
                                        {STRIPE_API_VERSION}
                                    </code>
                                    .
                                </p>
                            ) : null}
                        </div>
                    </li>
                    <li className="flex gap-2.5">
                        <span aria-hidden className={STEP_NUMBER}>
                            3
                        </span>
                        <div className="grid min-w-0 flex-1 gap-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                <p
                                    data-ph-unmask=""
                                    className="text-[13.5px] font-semibold"
                                >
                                    {setup.events.length === 1
                                        ? "Tick this event"
                                        : `Tick these ${setup.events.length} events`}
                                    , then save
                                </p>
                                <CopyButton
                                    value={setup.events.join("\n")}
                                    label="Copy all"
                                    thing="events"
                                    icon={false}
                                    aria-label="Copy all events"
                                />
                            </div>
                            <ul
                                aria-label="Events to tick"
                                className="flex flex-wrap gap-1.5"
                            >
                                {setup.events.map((event) => (
                                    <li key={event}>
                                        <code className="select-all rounded-md bg-muted px-[7px] py-0.5 font-mono text-[12px] text-foreground">
                                            {event}
                                        </code>
                                    </li>
                                ))}
                            </ul>
                            {/* Only Razorpay takes autopay; Cashfree has none (#824). */}
                            {provider === "RAZORPAY" ? (
                                <p
                                    data-ph-unmask=""
                                    className="text-[11.5px] leading-[1.45] text-muted-foreground"
                                >
                                    Autopay adds its own events when it is
                                    switched on.
                                </p>
                            ) : null}
                        </div>
                    </li>
                </ol>
            ) : setup ? (
                <p className="rounded-[10px] border border-dashed border-border-strong px-3 py-2.5 text-[12.5px] leading-[1.45] text-muted-foreground">
                    {`Saroh hasn't set the address ${name} should send payment updates to yet, so it can't be shown. Contact `}
                    <a
                        href={`mailto:${PROFILE.supportEmail}`}
                        className="text-foreground underline underline-offset-2 hover:text-muted-foreground active:text-foreground"
                        data-ph-unmask=""
                    >
                        Saroh support
                    </a>
                    {` before connecting. ${name} needs it to confirm payments.`}
                </p>
            ) : (
                <FailedRead
                    things="the webhook address"
                    reassurance={`${name} still needs it to confirm payments.`}
                />
            )}
        </section>
    );
}

/**
 * The webhook signing secret. "Generate one" makes a strong one in the
 * browser to paste into Razorpay too; it is shown in full once made so it
 * can be read and copied, and leaves the browser only in the save. One
 * typed can be shown the same way. Stripe makes its own (`issued`), so
 * there is nothing to generate. With one already saved (`kept`), an empty
 * field keeps it.
 */
export function WebhookSecretStep({
    n,
    provider,
    value,
    onChange,
    kept = false,
    issued = false,
    error,
}: {
    n?: number;
    provider: PaymentProviderName;
    value: string;
    onChange: (value: string) => void;
    /** A secret is already saved: leaving this empty keeps it. */
    kept?: boolean;
    /** The provider makes the secret (Stripe): it is pasted, never generated. */
    issued?: boolean;
    /** What is wrong with it, said under it. */
    error?: string;
}) {
    const name = providerName(provider);
    const headingId = useId();
    const fieldId = useId();
    const hintId = useId();
    const errorId = useId();
    const [shown, setShown] = useState(false);
    return (
        <section aria-labelledby={headingId} className="grid gap-2.5">
            <StepHeading n={n} id={headingId}>
                Webhook signing secret
            </StepHeading>
            <div className="grid gap-1.5">
                {/* The step's heading says it already: the label is for screen readers. */}
                <Label htmlFor={fieldId} className="sr-only">
                    Webhook signing secret
                </Label>
                <SecretInput
                    id={fieldId}
                    value={value}
                    onChange={onChange}
                    shown={shown}
                    onShown={setShown}
                    thing="webhook signing secret"
                    required={!kept}
                    aria-required={!kept}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${errorId} ${hintId}` : hintId}
                >
                    {issued ? null : (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="cursor-pointer"
                                aria-label="Generate a webhook signing secret"
                                onClick={() => {
                                    onChange(generateWebhookSecret());
                                    setShown(true);
                                }}
                            >
                                <RefreshCw aria-hidden className="size-4" />
                                Generate one
                            </Button>
                            <CopyButton
                                value={() => value.trim()}
                                label="Copy"
                                thing="webhook secret"
                                aria-label="Copy webhook signing secret"
                                disabled={!value.trim()}
                            />
                        </>
                    )}
                </SecretInput>
                {error ? (
                    <p
                        id={errorId}
                        className="text-[11.5px] leading-[1.45] text-destructive"
                    >
                        {error}
                    </p>
                ) : null}
                <p
                    id={hintId}
                    className="text-pretty text-[11.5px] leading-[1.45] text-muted-foreground"
                >
                    {kept
                        ? "A secret is already saved. Leave this empty to keep it. "
                        : null}
                    {issued
                        ? `${name} shows the signing secret on your endpoint. Reveal it and paste it here.`
                        : `Use the same secret here and in ${name}: type the one you set there, or generate one and paste it into ${name}'s webhook form.`}{" "}
                    It lets Saroh check that each payment update really came
                    from {name}.
                </p>
            </div>
        </section>
    );
}
