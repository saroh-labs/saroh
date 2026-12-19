"use client";

import { showError, showSuccess } from "@saroh/ui/toast";
import { useState } from "react";

import { runAction } from "@/lib/api/run-action";
import { setCustomerEmail } from "@/lib/communications/customer-emails-actions";
import type { EmailRow } from "@/lib/emails/queries";
import { useEmailsSaved } from "@/lib/emails/use-emails";
import { useOrgId } from "@/lib/query/org";

/**
 * An email's switch (the notice settings' PATCH, as Integrations' sheet
 * saves it): it moves as it is pressed, holds there until the list is read
 * again, and goes back with one sentence if the save is refused.
 */
export function useEmailSwitch() {
    const orgId = useOrgId();
    const saved = useEmailsSaved();
    const [held, setHeld] = useState<Record<string, boolean>>({});

    const shownOn = (row: EmailRow) =>
        row.switch ? (held[row.switch.kind] ?? row.switch.on) : true;

    const flip = async (row: EmailRow, on: boolean) => {
        const kind = row.switch?.kind;
        if (!kind || kind in held) return;
        setHeld((h) => ({ ...h, [kind]: on }));
        const res = await runAction(() =>
            setCustomerEmail({ kind, on }, orgId),
        );
        if (res?.ok) {
            await saved();
            showSuccess(`${row.label} ${on ? "on" : "off"}.`);
        } else if (res) {
            showError(res.error, "Nothing has changed.");
        }
        setHeld(({ [kind]: _, ...rest }) => rest);
    };

    return {
        shownOn,
        flip,
        saving: (row: EmailRow) =>
            Boolean(row.switch && row.switch.kind in held),
    };
}
