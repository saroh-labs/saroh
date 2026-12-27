"use client";

import type { LookId } from "@saroh/block-contract";
import { phoneNumberProblem } from "@saroh/block-contract";
import type { Ref } from "react";

import type {
    SignedInCustomer,
    SignInApi,
    SignInOptions,
} from "../account/api";
import { customerHandle } from "../account/api";
import { cn } from "../lib/utils";
import { SitePhoneInput } from "../phone-input";
import { WhatsappOptIn } from "../whatsapp-opt-in";
import type { InlineCodeHandle } from "./inline-code";
import { InlineCode } from "./inline-code";
import { bookStyles } from "./look-styles";
import type { BookingWhere } from "./model";
import { WhereAndNote } from "./where-and-note";

/**
 * Your details in a look (DEC-172, KD9, U10): signed in, "Booking as Asha
 * · Not you?"; else a name and the email, with the code asked under it
 * (`inline-code.tsx`) — the same words for every email. Then the phone,
 * optional, and the step's own questions (Where, the note).
 */

export function LookDetails({
    look,
    ids,
    business,
    customer,
    name,
    touched,
    signingOut,
    onName,
    onNotYou,
    signIn,
    codeRef,
    onCanSend,
    onSignedIn,
    phone,
    onPhone,
    whatsapp = null,
    where,
    forWaitlist,
}: {
    look?: LookId;
    ids: string;
    business: string;
    customer: SignedInCustomer | null;
    name: string;
    touched: boolean;
    signingOut: boolean;
    onName: (name: string) => void;
    onNotYou: () => void;
    signIn: { options: SignInOptions; api: SignInApi };
    codeRef: Ref<InlineCodeHandle>;
    /** Whether the code field would send a code now (`InlineCode`). */
    onCanSend?: (can: boolean) => void;
    onSignedIn: (who: SignedInCustomer) => void;
    phone: string;
    onPhone: (phone: string) => void;
    /** "Send me updates on WhatsApp", only while the business has it connected. */
    whatsapp?: { on: boolean; onChange: (on: boolean) => void } | null;
    where: {
        asksWhere: boolean;
        where: BookingWhere;
        onlyWhere: BookingWhere | null;
        note: string;
        onWhere: (where: BookingWhere) => void;
        onNote: (note: string) => void;
    };
    /** A full class's line: who they are is all it needs. */
    forWaitlist: boolean;
}) {
    const shape = bookStyles(look);
    // Asked of everyone not signed in (the words are the same for every
    // email), and after signing in only of an account with no name.
    const asksName = !customer?.name;
    const nameBad = touched && asksName && name.trim().length < 2;
    const phoneError = touched ? phoneNumberProblem(phone) : null;
    return (
        <div>
            {customer ? (
                <div
                    data-booking-as=""
                    className="border-site-border bg-site-surface rounded-site-s flex items-center gap-3 border p-4"
                >
                    <span
                        aria-hidden="true"
                        className="bg-site-accent-soft text-site-fg font-site-heading flex size-11 shrink-0 items-center justify-center rounded-full text-[17px]"
                    >
                        {(customer.name ?? customerHandle(customer))
                            .trim()
                            .charAt(0)
                            .toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold [overflow-wrap:anywhere]">
                            Booking as{" "}
                            {customer.name ?? customerHandle(customer)}
                        </span>
                        {customer.name ? (
                            <span className="text-site-body block text-[13.5px] [overflow-wrap:anywhere]">
                                {customerHandle(customer)}
                            </span>
                        ) : null}
                    </span>
                    <button
                        type="button"
                        onClick={onNotYou}
                        aria-disabled={signingOut}
                        className={cn(shape.link, signingOut && "opacity-60")}
                    >
                        Not you?
                    </button>
                </div>
            ) : null}

            {asksName ? (
                <div className={customer ? "mt-4" : ""}>
                    <label
                        htmlFor={`${ids}-name`}
                        className="text-site-fg block text-[13.5px] font-semibold"
                    >
                        Your name
                    </label>
                    <input
                        id={`${ids}-name`}
                        autoComplete="name"
                        value={name}
                        onChange={(e) => onName(e.target.value)}
                        aria-invalid={nameBad ? true : undefined}
                        aria-describedby={
                            nameBad ? `${ids}-name-error` : undefined
                        }
                        className={cn(
                            shape.field,
                            "mt-1.5 w-full",
                            nameBad && shape.fieldBad,
                        )}
                    />
                    {nameBad ? (
                        <p
                            id={`${ids}-name-error`}
                            className="text-site-fg mt-1.5 text-[13px] font-semibold"
                        >
                            Add your name.
                        </p>
                    ) : null}
                </div>
            ) : null}

            {customer ? null : (
                <InlineCode
                    ids={ids}
                    options={signIn.options}
                    api={signIn.api}
                    onSignedIn={onSignedIn}
                    handle={codeRef}
                    onCanSend={onCanSend}
                    shape={shape}
                />
            )}

            {forWaitlist ? null : (
                <>
                    <div className="mt-4">
                        <label
                            htmlFor={`${ids}-phone`}
                            className="text-site-fg block text-[13.5px] font-semibold"
                        >
                            Phone{" "}
                            <span className="text-site-muted font-normal">
                                Optional
                            </span>
                        </label>
                        <SitePhoneInput
                            id={`${ids}-phone`}
                            className="mt-1.5"
                            box={cn(shape.field, "w-full")}
                            value={phone}
                            onValueChange={onPhone}
                            placeholder="So we can call you"
                            invalid={Boolean(phoneError)}
                            describedBy={
                                phoneError ? `${ids}-phone-error` : undefined
                            }
                        />
                        {phoneError ? (
                            <p
                                id={`${ids}-phone-error`}
                                className="text-site-fg mt-1.5 text-[13px] font-semibold"
                            >
                                {phoneError}
                            </p>
                        ) : null}
                    </div>
                    {whatsapp ? (
                        <WhatsappOptIn
                            id={`${ids}-updates`}
                            className="mt-3"
                            checked={whatsapp.on}
                            onChange={whatsapp.onChange}
                        />
                    ) : null}
                    <WhereAndNote ids={ids} business={business} {...where} />
                </>
            )}
        </div>
    );
}
