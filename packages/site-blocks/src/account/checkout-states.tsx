"use client";

import type { ReactNode } from "react";

import { destructiveAlertClasses } from "../alert";
import { cn } from "../lib/utils";
import { sheetButton } from "./sheet";

/** The wait for the provider's word, in the pack and join sheets. */
export function ConfirmingPayment({
    late,
    lateWords,
    paying,
    onClose,
}: {
    /** Asked long enough: say it's slow, and let them close it. */
    late: boolean;
    lateWords: string;
    /** What is being paid for, and how much. */
    paying: ReactNode;
    onClose: () => void;
}) {
    return (
        <div className="mt-3">
            <p role="status" className="text-site-fg text-[15px] font-semibold">
                Confirming your payment
            </p>
            <p className="text-site-body mt-1 text-sm leading-normal">
                {late
                    ? `This is taking longer than usual. You can close this. ${lateWords}`
                    : "Hold on a moment while we confirm it with the payment provider."}
            </p>
            <p className="text-site-muted mt-3 text-sm">{paying}</p>
            {late ? (
                <button
                    type="button"
                    onClick={onClose}
                    className={sheetButton(false)}
                >
                    Close
                </button>
            ) : null}
        </div>
    );
}

/** A checkout that came to nothing: why, and the one thing to press. */
export function CheckoutStopped({
    children,
    action,
    onAction,
}: {
    children: ReactNode;
    action: string;
    onAction: () => void;
}) {
    return (
        <>
            <p role="alert" className={cn(destructiveAlertClasses, "mt-3")}>
                {children}
            </p>
            <button
                type="button"
                onClick={onAction}
                className={sheetButton(false)}
            >
                {action}
            </button>
        </>
    );
}
