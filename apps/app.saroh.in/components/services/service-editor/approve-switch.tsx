"use client";

import { Label } from "@saroh/ui/label";
import { Switch } from "@saroh/ui/switch";
import { useId, useState } from "react";

import { runAction } from "@/lib/api/run-action";
import { updateService } from "@/lib/services/actions";

/**
 * "I approve each booking" (DEC-307): a customer's own booking of this
 * service waits as a request on Home until the team confirms or turns it
 * down. Saved as it is flipped, as Who can book it is. A service that
 * takes a deposit is refused by the API, and its sentence is shown here.
 * On a new service (`onChange`) it is part of the form, sent with Save.
 */
export function ApproveSwitch({
    serviceId,
    approves,
    disabled,
    orgId,
    onSaved,
    onChange,
}: {
    serviceId?: string;
    approves: boolean;
    disabled: boolean;
    orgId?: string;
    onSaved?: () => void;
    /** A new service's form: the switch is the draft's, saved with it. */
    onChange?: (next: boolean) => void;
}) {
    const id = useId();
    const lineId = useId();
    const [on, setOn] = useState(approves);
    const [busy, setBusy] = useState(false);
    const [refused, setRefused] = useState<string | null>(null);

    async function flip(next: boolean) {
        setRefused(null);
        setOn(next);
        if (onChange || !serviceId) {
            onChange?.(next);
            return;
        }
        const res = await runAction(
            () => updateService(serviceId, { approveEachBooking: next }, orgId),
            { quiet: true, setBusy },
        );
        if (res?.ok) {
            onSaved?.();
            return;
        }
        setOn(!next);
        setRefused(
            res ? res.error : "That wasn't saved. Check your connection.",
        );
    }

    return (
        <section
            data-approve-each=""
            className="grid gap-1.5 rounded-xl border border-border bg-card px-4 py-3.5"
        >
            <div className="flex items-center justify-between gap-3">
                <Label
                    htmlFor={id}
                    data-ph-unmask=""
                    className="text-sm font-semibold text-foreground"
                >
                    I approve each booking
                </Label>
                <Switch
                    id={id}
                    checked={on}
                    aria-describedby={lineId}
                    aria-busy={busy}
                    disabled={disabled || busy}
                    onCheckedChange={(next) => void flip(next)}
                    className="coarse:my-2.5"
                />
            </div>
            <p
                id={lineId}
                data-ph-unmask=""
                className="text-[12.5px] text-muted-foreground"
            >
                {on
                    ? "Customers' bookings wait as requests until you confirm them. They're told either way."
                    : "Customers' bookings are confirmed as soon as they book."}
            </p>
            {refused ? (
                <p role="alert" className="text-[12.5px] text-destructive">
                    {refused}
                </p>
            ) : null}
        </section>
    );
}
