"use client";

import { useId } from "react";

import { ProviderSetupSheet } from "@/components/providers/connections/provider-setup-sheet";
import { StatusBadge } from "@/components/shared/lists/status-badge";
import { useEmailList } from "@/lib/emails/use-emails";
import { commsProviderName } from "@/lib/providers/rows";
import { useProvidersScreen } from "@/lib/providers/use-providers";

/**
 * Emails › Sending's "Email service" (EMM3, DEC-303): which service sends
 * the business's emails, from which address, and whether it does; Manage or
 * Connect opens the provider sheet here, as Integrations does (read-first,
 * no redirect), so a phone reaches it too.
 */
export function EmailServiceCard({
    fromAddress,
}: {
    fromAddress: string | null;
}) {
    const id = useId();
    const list = useEmailList();
    const data = list.data;
    if (!data) return null;
    const { connected, key } = data.provider;
    const name = key ? commsProviderName(key) : "Email service";
    return (
        <section
            id="email-service"
            aria-labelledby={id}
            className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
        >
            <h2 id={id} data-ph-unmask="" className="label">
                Email service
            </h2>
            <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        {connected ? name : "No email service yet"}
                        <StatusBadge tone={connected ? "ok" : "attention"}>
                            {connected ? "Connected" : "Not connected"}
                        </StatusBadge>
                    </p>
                    <p
                        data-ph-unmask=""
                        className="text-sm text-muted-foreground"
                    >
                        {connected
                            ? fromAddress
                                ? `Sends your emails from ${fromAddress}.`
                                : "Sends your emails to customers."
                            : "Connect one so these emails reach your customers."}
                    </p>
                </div>
                {data.canChange ? (
                    <ServiceSheet connected={connected} provider={key} />
                ) : null}
            </div>
        </section>
    );
}

/** Manage or Connect: the Integrations sheet, opened here. */
function ServiceSheet({
    connected,
    provider,
}: {
    connected: boolean;
    provider: string | null;
}) {
    const providers = useProvidersScreen();
    return (
        <ProviderSetupSheet
            kind="messaging"
            label={provider ? commsProviderName(provider) : "Email service"}
            trigger={connected ? "Manage" : "Connect"}
            urgent={false}
            channel="EMAIL"
            provider={provider ?? undefined}
            connected={providers.data?.messaging ?? []}
        />
    );
}
