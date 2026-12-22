"use client";

import { useEffect, useState } from "react";

import { destructiveAlertClasses } from "../alert";
import { cn } from "../lib/utils";
import type { AccountRenewQuote } from "./model";
import { accountDate, accountMoney } from "./model";
import type { RenewQuoteResult, RenewResult } from "./plan-api";
import { PLAN_OFFLINE } from "./plan-api";
import { Sheet, sheetAltButton, sheetButton } from "./sheet";

/** "You pay ₹2,500 for 4 Jan to 4 Feb. Your next renewal is 4 Feb." */
export function renewWords(q: AccountRenewQuote): string {
    const money = accountMoney(q.amount, q.currency);
    const from = accountDate(q.periodStart, q.timezone);
    const to = accountDate(q.periodEnd, q.timezone);
    return `You pay ${money} for ${from} to ${to}. Your next renewal is ${accountDate(q.nextRenewal, q.timezone)}.`;
}

/**
 * Renew now from the account (DEC-316 follow-up): the plan, the period it
 * pays for and the amount, then "Renew and pay", which makes the renewal
 * invoice and opens its pay link. Pressed twice, nothing new is made.
 */
export function RenewSheet({
    plan,
    onClose,
    quote,
    renew,
    onRenewed,
}: {
    /** The plan to renew; the sheet is closed while null. */
    plan: { ref: string; name: string } | null;
    onClose: () => void;
    quote: (ref: string) => Promise<RenewQuoteResult>;
    renew: (ref: string) => Promise<RenewResult>;
    /** Renewed with nothing left to pay (already paid). */
    onRenewed: (message: string) => void;
}) {
    return (
        <Sheet
            open={plan !== null}
            onClose={onClose}
            title={plan ? `Renew ${plan.name}?` : "Renew"}
        >
            {plan ? (
                <RenewConfirm
                    key={plan.ref}
                    plan={plan}
                    quote={quote}
                    renew={renew}
                    onClose={onClose}
                    onRenewed={onRenewed}
                />
            ) : null}
        </Sheet>
    );
}

function RenewConfirm({
    plan,
    quote,
    renew,
    onClose,
    onRenewed,
}: {
    plan: { ref: string; name: string };
    quote: (ref: string) => Promise<RenewQuoteResult>;
    renew: (ref: string) => Promise<RenewResult>;
    onClose: () => void;
    onRenewed: (message: string) => void;
}) {
    const [read, setRead] = useState<RenewQuoteResult | null>(null);
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);
    useEffect(() => {
        let live = true;
        void quote(plan.ref)
            .catch((): RenewQuoteResult => ({
                ok: false,
                message: PLAN_OFFLINE,
            }))
            .then((r) => live && setRead(r));
        return () => {
            live = false;
        };
    }, [plan.ref, quote]);

    async function submit() {
        if (busy) return;
        setBusy(true);
        setProblem(null);
        const r = await renew(plan.ref).catch((): RenewResult => ({
            ok: false,
            message: PLAN_OFFLINE,
        }));
        if (r.ok && r.url) {
            // The pay page is the business's own; the link was made just now.
            window.location.assign(r.url);
            return;
        }
        setBusy(false);
        if (r.ok) onRenewed(`${plan.name} is renewed.`);
        else setProblem(r.message);
    }

    if (read === null) {
        return (
            <p role="status" className="text-site-body mt-3 text-[15px]">
                Working out what renewing comes to…
            </p>
        );
    }
    if (!read.ok) {
        return (
            <p role="alert" className={cn(destructiveAlertClasses, "mt-3")}>
                {read.message}
            </p>
        );
    }
    return (
        <>
            <p className="text-site-body mt-3 text-[15px] leading-normal">
                {renewWords(read.quote)}
            </p>
            {problem ? (
                <p role="alert" className={cn(destructiveAlertClasses, "mt-3")}>
                    {problem}
                </p>
            ) : null}
            <button
                type="button"
                aria-disabled={busy}
                onClick={() => void submit()}
                className={sheetButton(busy)}
            >
                {busy ? "Renewing…" : "Renew and pay"}
            </button>
            <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className={sheetAltButton}
            >
                Not now
            </button>
        </>
    );
}
