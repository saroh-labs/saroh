"use client";

import { RadioCards } from "@saroh/ui/choice-group";
import { FailedState } from "@saroh/ui/data-state";
import { FormDialog } from "@saroh/ui/form-dialog";
import { Skeleton } from "@saroh/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";

import { emailTestAddressesRead } from "@/lib/emails/queries";
import { useOrgId } from "@/lib/query/org";

/** The member the last test went to, in this browser. */
const LAST_TO = "saroh.emails.test-to";

function lastChoice(): string | null {
    try {
        return window.localStorage.getItem(LAST_TO);
    } catch {
        return null;
    }
}

function remember(userId: string) {
    try {
        window.localStorage.setItem(LAST_TO, userId);
    } catch {
        // Private mode: the choice is just not kept.
    }
}

/**
 * Send test, everywhere it is offered (header, a row's ⋯, one email, the
 * editor): who it goes to, from this business's members with a verified
 * address, never one typed in. Your own is first and the default; the last
 * choice is kept per browser. `onSend` gets the member's user id, or
 * nothing for your own, and says whether it went.
 */
export function SendTestDialog({
    open,
    onOpenChange,
    onSend,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSend: (memberUserId?: string) => Promise<boolean>;
}) {
    const id = useId();
    const addresses = useQuery({
        ...emailTestAddressesRead.options(useOrgId(), {}),
        enabled: open,
    });
    const [picked, setPicked] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const list = addresses.data ?? [];
    const you = list.find((a) => a.you) ?? list.at(0);
    const remembered = open ? (picked ?? lastChoice()) : null;
    const chosen = list.some((a) => a.userId === remembered)
        ? remembered
        : (you?.userId ?? null);

    const close = () => {
        setPicked(null);
        onOpenChange(false);
    };

    return (
        <FormDialog
            open={open}
            size="sm"
            title="Send a test"
            description="It goes with sample details, so you see what customers get."
            saveLabel="Send"
            savingLabel="Sending…"
            saveOff={!chosen}
            pending={sending}
            onClose={close}
            onSubmit={async () => {
                if (!chosen) return;
                setSending(true);
                try {
                    remember(chosen);
                    const ok = await onSend(
                        chosen === you?.userId && you.you ? undefined : chosen,
                    );
                    if (ok) close();
                } finally {
                    setSending(false);
                }
            }}
        >
            <fieldset className="grid gap-2">
                <legend
                    data-ph-unmask=""
                    id={`${id}-to`}
                    className="mb-2 text-[13px] font-semibold"
                >
                    Send it to
                </legend>
                {addresses.isError && !addresses.data ? (
                    <FailedState
                        size="inline"
                        title="Couldn't load your team's addresses."
                        onRetry={() => void addresses.refetch()}
                        retrying={addresses.isFetching}
                    />
                ) : addresses.isPending ? (
                    <Skeleton aria-hidden className="h-12 w-full" />
                ) : (
                    <RadioCards
                        labelledBy={`${id}-to`}
                        value={chosen}
                        onChange={setPicked}
                        options={list.map((a) => ({
                            value: a.userId,
                            label: a.you ? "Me" : (a.name ?? a.email),
                            note: a.email,
                        }))}
                    />
                )}
            </fieldset>
        </FormDialog>
    );
}
