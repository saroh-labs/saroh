"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { showError, showSuccess } from "@saroh/ui/toast";
import { useId, useState } from "react";

import { runAction } from "@/lib/api/run-action";
import { consentSource } from "@/lib/customer-workspace/timeline";
import { useLeadsSave } from "@/lib/leads/use-leads";
import { setConsent } from "@/lib/messages/actions";
import type {
    ConsentStatus,
    ConsentStop,
    MessageChannel,
} from "@/lib/messages/constants";
import { CHANNEL_LABEL, MESSAGE_CHANNELS } from "@/lib/messages/constants";

/**
 * Consent / unsubscribe control for a lead's contact (S6-002). One row per
 * channel showing the contact's current opt state (GRANTED / REVOKED / no record
 * = allowed), with a button to flip it via the `setConsent` server action
 * (`consent:write`). Revoking a channel makes the composer warn and the send
 * gate SUPPRESS — this is the honoured unsubscribe. A stop the customer made
 * can't be granted back: its button is off and the row says why. Refreshes on success so the
 * composer + this control stay in sync.
 */
export function ConsentToggle({
    contactId,
    consent,
    stops = {},
    canWrite = true,
}: {
    /** `consent:write`: may grant or revoke. Without it each row only reads. */
    canWrite?: boolean;
    contactId: string;
    /** Current consent status per channel; absent = no record (allowed). */
    consent: Partial<Record<MessageChannel, ConsentStatus>>;
    /** Who made each stop: the reason said, and whether it can be undone. */
    stops?: Partial<Record<MessageChannel, ConsentStop>>;
}) {
    const id = useId();
    const save = useLeadsSave();
    const [busy, setBusy] = useState<MessageChannel | null>(null);

    async function toggle(channel: MessageChannel, next: ConsentStatus) {
        const res = await runAction(
            () => setConsent({ contactId, channel, status: next }, save.orgId),
            { setBusy: (on) => setBusy(on ? channel : null) },
        );
        if (!res) return;
        if (!res.ok) {
            showError(res.error);
            return;
        }
        showSuccess(
            next === "GRANTED"
                ? `${CHANNEL_LABEL[channel]} turned back on.`
                : `${CHANNEL_LABEL[channel]} consent revoked.`,
        );
        void save.saved();
    }

    return (
        <ul className="grid gap-2">
            {MESSAGE_CHANNELS.map((channel, index) => {
                const status = consent[channel];
                const revoked = status === "REVOKED";
                const next: ConsentStatus = revoked ? "GRANTED" : "REVOKED";
                const stop = revoked ? stops[channel] : undefined;
                const why = stop
                    ? consentSource({ status: "REVOKED", source: stop.source })
                    : null;
                return (
                    <li
                        key={channel}
                        style={{ "--wk-i": index } as React.CSSProperties}
                        className="wk-item flex items-center justify-between gap-3"
                    >
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">
                                    {CHANNEL_LABEL[channel]}
                                </span>
                                <Badge
                                    variant={
                                        revoked ? "destructive" : "secondary"
                                    }
                                >
                                    {status ?? "No record"}
                                </Badge>
                            </div>
                            {why ? (
                                <p
                                    id={`${id}-${channel}`}
                                    className="mt-1 text-xs text-muted-foreground"
                                >
                                    {why}
                                </p>
                            ) : null}
                        </div>
                        {canWrite ? (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="wk-press"
                                onClick={() => toggle(channel, next)}
                                busy={busy === channel}
                                busyLabel="Saving…"
                                disabled={stop?.theirs}
                                aria-describedby={
                                    why ? `${id}-${channel}` : undefined
                                }
                            >
                                {revoked ? "Grant" : "Revoke"}
                            </Button>
                        ) : null}
                    </li>
                );
            })}
        </ul>
    );
}
