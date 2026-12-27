"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { CopyButton } from "@saroh/ui/copy-button";
import { Label } from "@saroh/ui/label";
import { showSuccess } from "@saroh/ui/toast";
import { useId, useState } from "react";

import { reportFailure } from "@/components/billing/plan-refusal";
import { runAction } from "@/lib/api/run-action";
import { setEmailWebhookSecret } from "@/lib/providers/actions";
import type { ConnectedCommsProvider } from "@/lib/providers/service";
import { asOrg, useSettingsSave } from "@/lib/settings/use-settings";

import { SecretInput, StepHeading } from "./payment-webhook-steps";

/** The Resend events Saroh reads (`email-events.ts` in the API). */
export const RESEND_EVENTS = [
    "email.delivered",
    "email.delivery_delayed",
    "email.bounced",
    "email.complained",
] as const;

/** Whether a pasted secret looks like Resend's: `whsec_` and the rest. */
export function looksLikeSigningSecret(value: string): boolean {
    return /^whsec_[A-Za-z0-9+/]{16,}={0,2}$/.test(value.trim());
}

/**
 * Email service › Delivery reports, for a Resend connection: the address
 * to add in Resend's Webhooks, the events to tick, and its signing secret,
 * saved on its own (the keys stay). The secret goes in only; the field
 * starts empty and the badge says whether one is saved.
 */
export function EmailReports({
    current,
}: {
    current: ConnectedCommsProvider & {
        reports: { url: string | null; on: boolean };
    };
}) {
    const save = useSettingsSave();
    const headingId = useId();
    const fieldId = useId();
    const [secret, setSecret] = useState("");
    const [shown, setShown] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const { url, on } = current.reports;

    async function submit() {
        if (!looksLikeSigningSecret(secret)) {
            setError(
                "Paste the signing secret from the webhook in Resend. It starts with whsec_.",
            );
            return;
        }
        setError(null);
        const res = await runAction(
            () => setEmailWebhookSecret(secret.trim(), ...asOrg(save.orgId)),
            { setBusy },
        );
        if (!res) return;
        if (!res.ok) {
            if (res.field === "webhookSecret") setError(res.error);
            else reportFailure(res);
            return;
        }
        setSecret("");
        showSuccess(
            "Resend webhook saved.",
            "Saroh is told when an email is delivered or bounces.",
        );
        save.saved({ shell: true });
    }

    return (
        <section
            aria-labelledby={headingId}
            className="grid gap-2.5 rounded-[10px] border border-border p-3.5"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <StepHeading id={headingId}>Delivery reports</StepHeading>
                <Badge variant={on ? "success" : "neutral"}>
                    {on ? "On" : "Off"}
                </Badge>
            </div>
            <p
                data-ph-unmask=""
                className="text-[12.5px] leading-[1.45] text-muted-foreground"
            >
                Resend can tell Saroh when an email is delivered or bounces. A
                customer whose address bounces, or who marks an email as spam,
                stops getting emails. In Resend, open Webhooks › Add endpoint.
            </p>
            {url ? (
                <div className="grid gap-1.5">
                    <code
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
                </div>
            ) : (
                <p
                    data-ph-unmask=""
                    className="text-[12.5px] text-muted-foreground"
                >
                    The webhook address isn&apos;t available here yet.
                </p>
            )}
            <ul aria-label="Events to tick" className="flex flex-wrap gap-1.5">
                {RESEND_EVENTS.map((event) => (
                    <li key={event}>
                        <code className="select-all rounded-md bg-muted px-[7px] py-0.5 font-mono text-[12px] text-foreground">
                            {event}
                        </code>
                    </li>
                ))}
            </ul>
            <div className="grid gap-1.5">
                <Label htmlFor={fieldId}>Signing secret</Label>
                <SecretInput
                    id={fieldId}
                    value={secret}
                    onChange={(v) => {
                        setSecret(v);
                        setError(null);
                    }}
                    shown={shown}
                    onShown={setShown}
                    thing="signing secret"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={`${fieldId}-hint`}
                />
                <p
                    id={`${fieldId}-hint`}
                    className={
                        error
                            ? "text-[11.5px] leading-[1.45] text-destructive"
                            : "text-[11.5px] leading-[1.45] text-muted-foreground"
                    }
                >
                    {error ??
                        (on
                            ? "Saved. Paste a new one to replace it."
                            : "Shown on the webhook's page in Resend after you add it.")}
                </p>
            </div>
            <Button
                type="button"
                variant="outline"
                className="w-fit"
                disabled={busy || !secret.trim()}
                aria-busy={busy || undefined}
                onClick={() => void submit()}
            >
                Save signing secret
            </Button>
        </section>
    );
}
