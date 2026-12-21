"use client";

import { Button } from "@saroh/ui/button";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@saroh/ui/sheet";
import { showError, showSuccess } from "@saroh/ui/toast";
import { useState } from "react";

import { PersonSearch } from "@/components/customers/person-search";
import { runAction } from "@/lib/api/run-action";
import { linkCustomer } from "@/lib/orders/actions";
import { useOrderSave } from "@/lib/orders/use-orders";

/** Why a role without `order:edit` sees the button off. */
export const LINK_CUSTOMER_WHY =
    "Only someone who can change orders can link one.";

/**
 * "Link to a customer" on an order no customer page shows (DEC-316,
 * VG9-Notes "Fix by hand"): a walk-in, or a store customer no contact
 * stands for (a phone several people share). Opens the name-or-phone
 * search Check someone in uses; the person picked is linked, and the
 * order joins their page. Off, with the one line why, for a role that
 * can't change orders; no search for one that can't read customers.
 */
export function LinkCustomer({
    orderId,
    canEdit,
    canSearch,
}: {
    orderId: string;
    /** `order:edit`. */
    canEdit: boolean;
    /** `contact:read`: the search. */
    canSearch: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const { orgId, saved } = useOrderSave();
    const allowed = canEdit && canSearch;

    async function pick(person: { id: string; name: string | null }) {
        const result = await runAction(
            () => linkCustomer(orderId, person.id, orgId),
            { setBusy },
        );
        if (!result) return;
        if (!result.ok) {
            showError(result.error);
            return;
        }
        setOpen(false);
        showSuccess(`Linked to ${person.name ?? "them"}`);
        await saved();
    }

    return (
        <div className="rounded-xl border border-border bg-card px-4 py-3">
            <p
                data-ph-unmask=""
                className="text-[12.5px] text-muted-foreground"
            >
                Not linked to a customer, so it isn&apos;t on anyone&apos;s
                page.
            </p>
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                disabled={!allowed}
                aria-describedby={allowed ? undefined : `${orderId}-link-why`}
                onClick={() => setOpen(true)}
            >
                Link to a customer
            </Button>
            {allowed ? null : (
                <p
                    id={`${orderId}-link-why`}
                    data-ph-unmask=""
                    className="mt-1.5 text-[11.5px] text-muted-foreground"
                >
                    {canEdit
                        ? "Your role can’t look customers up."
                        : LINK_CUSTOMER_WHY}
                </p>
            )}
            <Sheet open={open} onOpenChange={(o) => !busy && setOpen(o)}>
                <SheetContent
                    side="bottom"
                    className="max-h-[90dvh] sm:mx-auto sm:max-w-lg"
                >
                    <SheetHeader>
                        <SheetTitle>Link to a customer</SheetTitle>
                        <SheetDescription>
                            Find them by name or phone. The order goes on their
                            page.
                        </SheetDescription>
                    </SheetHeader>
                    <div aria-busy={busy} className="overflow-y-auto px-4 pb-4">
                        <PersonSearch
                            open={open}
                            onPick={(r) => !busy && void pick(r)}
                        />
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    );
}
