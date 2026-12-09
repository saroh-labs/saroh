"use client";

import { showSuccess } from "@saroh/ui/toast";
import { useState } from "react";

import { reportFailure } from "@/components/billing/plan-refusal";
import { runAction } from "@/lib/api/run-action";
import { providerName } from "@/lib/payments/providers";
import { setWebhookSecret } from "@/lib/providers/actions";
import { needsWebhookSecret, stripeKeyProblems } from "@/lib/providers/rows";
import type {
    ConnectedPaymentProvider,
    PaymentWebhookSetup,
} from "@/lib/providers/service";
import { isTestKey } from "@/lib/providers/webhook";
import { asOrg, useSettingsSave } from "@/lib/settings/use-settings";
import { FormSheet } from "@saroh/ui/form-sheet";

import { WebhookAddressStep, WebhookSecretStep } from "./payment-webhook-steps";

/**
 * A connected payment provider's webhook on its own: the address and the
 * events to check in the provider's dashboard, and the signing secret,
 * changed without entering the keys again. Mounted when opened, so each
 * opening is a fresh draft. The secret goes in only: it is never read back,
 * so the field starts empty and an empty Save keeps what is saved.
 */
export function PaymentWebhookSheet({
    current,
    setup,
    onClose,
}: {
    current: ConnectedPaymentProvider;
    /** Its webhook as the API gives it; `null` when unread. */
    setup: PaymentWebhookSetup | null;
    onClose: () => void;
}) {
    const save = useSettingsSave();
    const provider = current.provider;
    const name = providerName(provider);
    const [secret, setSecret] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const missing = needsWebhookSecret(current);
    // Cashfree signs with the key secret: a secret of its own here would
    // stop its updates verifying, so there is only the address to check.
    const asksSecret = setup?.secretRequired ?? provider !== "CASHFREE";
    const address = (
        <WebhookAddressStep
            n={1}
            provider={provider}
            setup={setup}
            testMode={isTestKey(current.publicKey ?? "")}
        />
    );
    const title = `${name} webhook`;

    if (!asksSecret) {
        return (
            <FormSheet
                wide
                open
                title={title}
                description={`Where ${name} sends payment updates for this business.`}
                onClose={onClose}
                doneOnly
                doneLabel="Close"
            >
                {address}
                <p className="text-pretty text-[11.5px] leading-[1.45] text-muted-foreground">
                    {name} signs its payment updates with your key secret, so
                    there&apos;s no separate secret to add.
                </p>
            </FormSheet>
        );
    }

    async function submit() {
        const value = secret.trim();
        const wrong = !value
            ? "Enter the webhook signing secret."
            : provider === "STRIPE"
              ? stripeKeyProblems(
                    { publishable: "", restricted: "", webhookSecret: value },
                    false,
                ).webhookSecret
              : undefined;
        if (wrong) return setError(wrong);
        const res = await runAction(
            () => setWebhookSecret(provider, value, ...asOrg(save.orgId)),
            { setBusy: setSaving },
        );
        if (!res) return;
        if (!res.ok) {
            // The API's refusal of the secret is said under it.
            if (res.field === "webhookSecret") return setError(res.error);
            return reportFailure(res);
        }
        showSuccess(`${name} webhook secret saved.`);
        onClose();
        save.saved({ shell: true });
    }

    return (
        <FormSheet
            wide
            open
            title={title}
            description={`Where ${name} sends payment updates, and the secret that proves they came from ${name}. The secret is sealed when saved and never shown again.`}
            pending={saving}
            // An edit with nothing typed keeps the saved secret and closes.
            dirty={secret.trim() !== ""}
            saveLabel={missing ? "Add webhook secret" : "Save"}
            onClose={onClose}
            onSubmit={submit}
        >
            {address}
            <WebhookSecretStep
                n={2}
                provider={provider}
                value={secret}
                onChange={(value) => {
                    setSecret(value);
                    setError(null);
                }}
                kept={!missing}
                issued={provider === "STRIPE"}
                error={error ?? undefined}
            />
        </FormSheet>
    );
}
