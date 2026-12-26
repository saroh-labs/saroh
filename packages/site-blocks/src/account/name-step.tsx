"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { destructiveAlertClasses } from "../alert";
import { cn } from "../lib/utils";
import type { FoundAs, NameResult, SignedInCustomer, SignInApi } from "./api";

/** Whether a first sign-in is asked their name: none yet, and a way to save it. */
export function needsName(
    customer: SignedInCustomer,
    api: Pick<SignInApi, "updateName">,
): boolean {
    return api.updateName !== undefined && !customer.name?.trim();
}

/*
 * Who is waiting to be asked their name. Kept outside the sign-in that
 * found them: signing in redraws the page as signed in and takes that
 * sign-in away, so the question is drawn once, by the site's frame.
 */
let waiting: SignedInCustomer | null = null;
const listeners = new Set<() => void>();

/** Ask this customer their name (`null`: asked, or left for later). */
export function askNameOf(customer: SignedInCustomer | null): void {
    waiting = customer;
    listeners.forEach((listener) => listener());
}

/** The customer waiting to be asked their name, if any. */
export function useNameAsk(): SignedInCustomer | null {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => waiting,
        () => null,
    );
}

/*
 * What a sign-in found (DEC-319), kept the same way: the sign-in that
 * linked them goes as the page redraws, so the frame says the one line.
 */
let found: FoundAs | null = null;

/** Say, once, that the business already had them (`null`: said). */
export function tellFound(as: FoundAs | null): void {
    found = as;
    listeners.forEach((listener) => listener());
}

export function useFound(): FoundAs | null {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => found,
        () => null,
    );
}

/** "We found your membership at Ironworks." */
export function foundLine(as: FoundAs, businessName: string): string {
    return `We found your ${as} at ${businessName}.`;
}

export const NAME_TITLE = "What's your name?";

/** Who the name is for, in the business's name. */
export function nameLead(businessName: string): string {
    return `You're signed in. Add your name so ${businessName} knows who you are.`;
}

/**
 * The one question after a first sign-in: "Your name", asked once,
 * when the account has none. A save that fails says so and stays, with the
 * name still typed, to try again. The words are Me's details sheet's.
 */
export function NameStep({
    save,
    onSaved,
    field,
    button,
}: {
    save: NonNullable<SignInApi["updateName"]>;
    onSaved: (customer: SignedInCustomer) => void;
    /** The surface's own input and primary button (sheet or look). */
    field: string;
    button: (off: boolean) => string;
}) {
    const input = useRef<HTMLInputElement>(null);
    const [name, setName] = useState("");
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);
    const off = busy || name.trim() === "";

    useEffect(() => {
        input.current?.focus();
    }, []);

    async function submit() {
        if (off) return;
        setBusy(true);
        setProblem(null);
        const result = await save(name.trim()).catch((): NameResult => ({
            ok: false,
            message: "We couldn't reach the business. Try again in a moment.",
        }));
        setBusy(false);
        if (result.ok) onSaved(result.customer);
        else setProblem(result.message);
    }

    return (
        <form
            noValidate
            data-name-step=""
            onSubmit={(event) => {
                event.preventDefault();
                void submit();
            }}
        >
            <label className="mt-3.5 block text-[13.5px] font-medium">
                Your name
                <input
                    ref={input}
                    type="text"
                    autoComplete="name"
                    maxLength={128}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={field}
                />
            </label>
            {problem ? (
                <p role="alert" className={cn(destructiveAlertClasses, "mt-3")}>
                    {problem}
                </p>
            ) : null}
            <button type="submit" disabled={off} className={button(off)}>
                {busy ? "Saving…" : "Save and continue"}
            </button>
        </form>
    );
}
