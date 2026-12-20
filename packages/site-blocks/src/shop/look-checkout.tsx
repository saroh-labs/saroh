"use client";

import type { LookId } from "@saroh/block-contract";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";

import type {
    SignedInCustomer,
    SignInApi,
    SignInOptions,
} from "../account/api";
import { destructiveAlertClasses } from "../alert";
import type { CheckoutOutcome, OpenCheckout } from "../booking-flow/checkout";
import { openProviderCheckout } from "../booking-flow/checkout";
import {
    leavesForProvider,
    returnPathHere,
    TO_PAYMENT_PAGE_WORDS,
} from "../booking-flow/hosted-checkout";
import type { InlineCodeHandle } from "../booking-flow/inline-code";
import { InlineCode } from "../booking-flow/inline-code";
import { bookStyles } from "../booking-flow/look-styles";
import { formatAmount } from "../lib/money";
import { pickupReadyWords } from "../lib/shop-facts";
import { siteImage } from "../lib/site-image";
import { usePublicVisit } from "../lib/use-public-visit";
import { cn } from "../lib/utils";
import { LookIcon } from "../look-icons";
import { SitePhoneInput } from "../phone-input";
import { readQrSource, withQrSource } from "../qr-source";
import type { BusinessReach } from "../reach-links";
import { ReachLinks } from "../reach-links";
import { taxWordOf, useSiteBusiness } from "../site-business";
import { SoldByLine } from "../sold-by";
import { useTestRelease } from "../test-release/context";
import { TestReleaseStopSheet } from "../test-release/test-release-stop";
import { WhatsappOptIn } from "../whatsapp-opt-in";
import type {
    CheckoutQuote,
    CheckoutStarted,
    DeliveryAddress,
    ShopCheckoutApi,
    ShopPayment,
    ShopProblem,
    ShopWay,
    StartCheckout,
} from "./api";
import { checkoutKey, SHOP_OFFLINE } from "./api";
import { testStopLine } from "./bag";
import {
    addressBlank,
    AddressFields,
    addressLeft,
    deliveryPhoneOk,
    EMPTY_ADDRESS,
    needsAddress,
    SavedAddress,
    trimmed,
} from "./bag-address";
import { onBagDraft, readBagDraft, writeBagDraft } from "./bag-draft-store";
import { lineKey } from "./bag-lines";
import { bagCount, clearBag, openBag, useBag } from "./bag-store";
import type { BagDraft } from "./checkout-helpers";
import {
    EMPTY_DRAFT,
    holdReason,
    MAX_ORDER_NOTE,
    notePrint,
    payChosen,
    STANDING_POLL_MS,
    STANDING_POLL_TRIES,
} from "./checkout-helpers";
import { CodeField, codeSettled, readCode } from "./code-field";
import { shopStyles } from "./look-shop";
import { orderConfirmationHref } from "./order-confirmation";
import { readPendingCheckout, writePendingCheckout } from "./pending-checkout";

/**
 * `/checkout` (DEC-172, DEC-289, plan 2026-12-07-001 U9): the board
 * FTS-Checkout A, one page in three steps, for every look, and drawn in
 * Classic's own shapes when there is no look (`shopStyles`, U16).
 *
 * 1 · How should it reach you? Pick-up or delivery, a real radio group with
 * what each costs and when (pick-up's "Ready from" from the business
 * hours). Delivery asks the address, or reads out the customer's last one
 * with "Use a different address". 2 · Your details: "Ordering as ‹name›",
 * or the email code inside the page; a phone for a pick-up; a GSTIN for a
 * business under GST, folded away; a note. 3 · How you'll pay, then the one
 * filled button: "Pay ₹940" before and after the code. A press before the
 * code moves to the code, and paying carries on by itself once it's in.
 *
 * PAYING says only what is known: the window is open; waiting for the
 * payment to come through; it didn't go through (with pay at the handover
 * and the business's phone beside the button); the window closed; the
 * checkout closed; it sold out while paying. Every failure says what was
 * charged and sits above the button that failed. A payment remembered from
 * an earlier page (`pending-checkout.ts`) is asked about again on arrival.
 *
 * On a desk the order stays in view on the right; on a phone it folds to
 * one line at the top. What is chosen and typed is the visit's draft
 * (`bag-draft-store.ts`), shared with the header's bag: a page loaded again
 * finds it, and the same bag placed twice is one order. Payment itself
 * (`booking-flow/checkout.ts`, `hosted-checkout.ts`, the server actions)
 * is unchanged (KTD-2).
 */

type Load =
    | { kind: "loading" }
    | { kind: "ready"; quote: CheckoutQuote }
    | { kind: "error"; message: string };

type Paying =
    | { kind: "idle" }
    | { kind: "starting" }
    | {
          kind: "window";
          started: CheckoutStarted;
          status: "open" | Exclude<CheckoutOutcome, "paid">;
      }
    | { kind: "confirming"; started: CheckoutStarted; tries: number }
    | { kind: "ended"; title: string; body: string };

/** The page's one title, for every look (board A). */
export const CHECKOUT_TITLE = "Check out";

/** A GSTIN as typed, tidied: capitals, no spaces. */
export const gstinTidy = (v: string) => v.replace(/\s+/g, "").toUpperCase();

/**
 * What's wrong with a GSTIN typed at checkout, or null: the shape only (two
 * digits, a PAN, an entity code, Z, a check character). The API checks it
 * again, check digit and all.
 */
export function gstinProblem(v: string): string | null {
    const g = gstinTidy(v);
    if (g === "") return null;
    return /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)
        ? null
        : "Check the GSTIN: 15 letters and digits, like 29ABCDE1234F1Z5.";
}

/** Two addresses as typed, compared without case or spacing. */
export function sameAddress(a: string | null, b: string | null): boolean {
    const norm = (v: string | null) =>
        (v ?? "")
            .toLowerCase()
            .replace(/[\s,.]+/g, " ")
            .trim();
    return norm(a) !== "" && norm(a) === norm(b);
}

/**
 * What the place button reads: "Pay ₹560", before and after the code; or,
 * paid at the handover, what is placed and when it is paid.
 */
export function lookPlaceLabel(input: {
    pay: ShopPayment | null;
    way: ShopWay | null;
    total: string;
    busy: boolean;
}): string {
    if (input.busy) return "Placing your order…";
    if (!input.total) return "Place order";
    if (input.pay === "ON_HANDOVER") {
        return input.way === "PICKUP"
            ? `Place order, pay ${input.total} at pick-up`
            : `Place order, pay ${input.total} on delivery`;
    }
    return `Pay ${input.total}`;
}

/** The line under the button: what is charged, and when. */
export function chargeWords(
    pay: ShopPayment | null,
    way: ShopWay | null,
): string | null {
    if (pay === "ON_HANDOVER") {
        return way === "PICKUP"
            ? "Nothing is charged now. Pay at the counter when you pick it up."
            : "Nothing is charged now. Pay when it's delivered.";
    }
    if (pay === "ONLINE") {
        return "A secure payment window opens over this page. Your order is placed once the payment comes through.";
    }
    return null;
}

/** What a pick-up's phone still needs, or null. */
export function pickupPhoneNote(phone: string | undefined): string | null {
    const p = phone?.trim() ?? "";
    if (p === "") return "Add a phone number for the pick-up.";
    return deliveryPhoneOk(p) ? null : "Check the phone number.";
}

/** What paying says, from what is known only. Pure. */
export function payingWords(
    status: "open" | Exclude<CheckoutOutcome, "paid"> | "confirming",
    {
        handover,
        upi = true,
        redirect = false,
    }: {
        handover: string | null;
        upi?: boolean;
        /** The payment leaves the page for Stripe's hosted Checkout. */
        redirect?: boolean;
    },
): { title: string; body: string; problem: boolean } {
    if (redirect && status === "open") {
        return {
            title: TO_PAYMENT_PAGE_WORDS,
            body: "Your order is placed once the payment comes through.",
            problem: false,
        };
    }
    if (redirect && status === "closed") {
        return {
            title: "You came back before paying",
            body: "Nothing was paid. Pay when you're ready.",
            problem: false,
        };
    }
    switch (status) {
        case "open":
            return {
                title: "Finish paying in the payment window",
                body: "It opens over this page. Your order is placed once the payment comes through.",
                problem: false,
            };
        case "confirming":
            return {
                title: "Waiting for your payment to come through",
                body: upi
                    ? "If you paid in your UPI app, there's no need to pay again. This page moves on by itself once it's through."
                    : "If you've paid, there's no need to pay again. This page moves on by itself once it's through.",
                problem: false,
            };
        case "failed":
            return {
                title: "The payment didn't go through",
                body: handover
                    ? `Nothing was taken. Try again, or choose ${handover.toLowerCase()}.`
                    : "Nothing was taken. Try again.",
                problem: true,
            };
        case "unavailable":
            return {
                title: "We couldn't open the payment window",
                body: "Check your connection and try again.",
                problem: true,
            };
        default:
            return {
                title: "The payment window closed",
                body: "Nothing was paid. Pay when you're ready.",
                problem: false,
            };
    }
}

/**
 * A look's checkout headings (5 Dec board, Checkout A): each step at 30px
 * and "Your order" at 26px, set left, in each look's own weight. Smaller
 * than the booking flow's steps, which share `bookStyles`. Classic keeps
 * its own.
 */
const CHECKOUT_TYPE: Record<LookId, string> = {
    folio: "font-site-heading font-light leading-tight tracking-[-0.015em]",
    quiet: "font-site-heading font-normal leading-[1.1] tracking-[-0.01em]",
    live: "font-site-heading font-extrabold leading-[0.95] tracking-[-0.035em] [font-stretch:80%]",
};
const CHECKOUT_STEP = "text-[calc(1.875rem*var(--site-heading-scale,1))]";
const CHECKOUT_ORDER = "text-[calc(1.625rem*var(--site-heading-scale,1))]";

/** A step's heading: its number in a disc, a tick once it's done. */
function StepHead({
    id,
    n,
    done,
    look,
    children,
}: {
    id: string;
    n: number;
    done: boolean;
    look?: LookId;
    children: ReactNode;
}) {
    return (
        <h2
            id={id}
            className={cn(
                "text-site-fg flex items-center gap-3",
                look
                    ? cn(CHECKOUT_TYPE[look], CHECKOUT_STEP)
                    : bookStyles(look).heading,
            )}
        >
            <span
                aria-hidden="true"
                className={cn(
                    "font-site-body inline-flex size-9 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold not-italic tracking-normal",
                    done
                        ? "bg-site-fg text-site-bg"
                        : "bg-site-accent text-site-accent-fg",
                )}
            >
                {done ? <LookIcon name="check" look={look} size={18} /> : n}
            </span>
            <span className="min-w-0">{children}</span>
        </h2>
    );
}

const bone = "bg-site-border rounded-site-s block";

/**
 * `/checkout` while it loads (audit #7): the title, three steps and the
 * order, in the page's own columns, so nothing jumps when it arrives.
 */
export function CheckoutSkeleton() {
    return (
        <section
            data-checkout-skeleton=""
            aria-busy="true"
            aria-label="Loading the checkout"
            className="max-w-site-content mx-auto w-full px-[var(--site-page-margin,20px)] pb-[var(--site-section-padding,64px)] pt-10"
        >
            <span className={cn(bone, "h-12 w-56 min-[700px]:h-16")} />
            <span
                className={cn(bone, "mt-6 h-[52px] w-full min-[1000px]:hidden")}
            />
            <div className="mt-8 grid gap-12 min-[1000px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] min-[1000px]:gap-16">
                <div className="grid content-start gap-4">
                    <span className={cn(bone, "h-9 w-3/5")} />
                    <span className={cn(bone, "h-16 w-full")} />
                    <span className={cn(bone, "h-16 w-full")} />
                    <span className={cn(bone, "mt-8 h-9 w-1/2")} />
                    <span className={cn(bone, "h-12 w-full")} />
                    <span className={cn(bone, "mt-8 h-9 w-1/2")} />
                    <span className={cn(bone, "rounded-site h-14 w-full")} />
                </div>
                <span className={cn(bone, "hidden h-80 min-[1000px]:block")} />
            </div>
        </section>
    );
}

export function LookCheckout({
    look,
    site,
    businessName,
    soldBy = null,
    api,
    account,
    apiUrl,
    openCheckout = openProviderCheckout,
    shopHref = "/shop",
    reach = null,
    whatsapp = false,
}: {
    look?: LookId;
    site: string;
    businessName: string;
    soldBy?: string | null;
    api: ShopCheckoutApi;
    account: {
        customer: SignedInCustomer | null;
        options: SignInOptions;
        signIn: SignInApi;
    };
    /** The public API: the visit read (hours) and the checkout's return. */
    apiUrl: string;
    openCheckout?: OpenCheckout;
    shopHref?: string;
    /** The business's phone and WhatsApp, offered when paying fails. */
    reach?: BusinessReach | null;
    /** The business has WhatsApp connected: offer "Send me updates on WhatsApp". */
    whatsapp?: boolean;
}) {
    const ids = useId();
    const shape = shopStyles(look);
    const router = useRouter();
    const items = useBag(site);
    const testRelease = useTestRelease() !== null;
    const seller = useSiteBusiness();
    const { address: addressBy, upi } = seller;
    const underGst = (seller.taxSystem ?? "gst") === "gst";
    const code = useRef<InlineCodeHandle>(null);
    const [customer, setCustomer] = useState(account.customer);
    const [draft, setDraft] = useState<BagDraft>(EMPTY_DRAFT);
    const [drafted, setDrafted] = useState(false);
    const [load, setLoad] = useState<Load>({ kind: "loading" });
    const [round, setRound] = useState(0);
    const [paying, setPaying] = useState<Paying>({ kind: "idle" });
    const [problem, setProblem] = useState<{
        reason: ShopProblem;
        message: string;
    } | null>(null);
    const [askCode, setAskCode] = useState(false);
    // Pay was pressed before the code: paying carries on once it's in.
    const pressed = useRef(false);
    // The GSTIN stays in this page's memory only, like the note.
    const [gstin, setGstin] = useState("");
    const [gstOpen, setGstOpen] = useState(false);
    // "Send me updates on WhatsApp" (DEC-306): unticked until they tick it.
    const [whatsappOptIn, setWhatsappOptIn] = useState(false);
    // "Have a code?" in the order (D63): the bag's field, the bag's rules.
    const [codeOpen, setCodeOpen] = useState(false);
    const [codeInput, setCodeInput] = useState<string | null>(null);
    const [codeError, setCodeError] = useState<string | null>(null);
    const [stop, setStop] = useState<string | null>(null);
    const [source] = useState(readQrSource);
    const session = useRef<{ close: () => void } | null>(null);
    const { state: visit } = usePublicVisit({ siteId: site, apiUrl });

    // The visit's draft, read after the first paint (the server has none),
    // and a payment an earlier page left being confirmed.
    useEffect(() => {
        /* eslint-disable react-hooks/set-state-in-effect -- restored once after hydration */
        setDraft(readBagDraft(site, addressBy));
        setDrafted(true);
        const pending = account.customer ? readPendingCheckout(site) : null;
        if (pending) {
            setPaying({
                kind: "confirming",
                started: {
                    orderId: pending,
                    orderNumber: "",
                    total: "",
                    currency: "",
                    payment: null,
                },
                tries: 0,
            });
        }
        /* eslint-enable react-hooks/set-state-in-effect */
        // The header's bag changes the code: take it, keep the rest.
        return onBagDraft((changed) => {
            if (changed !== site) return;
            const kept = readBagDraft(site, addressBy);
            setDraft((d) =>
                d.code === kept.code ? d : { ...d, code: kept.code },
            );
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once a site
    }, [site, addressBy]);
    useEffect(() => {
        if (drafted) writeBagDraft(site, draft);
    }, [site, draft, drafted]);
    const change = (fn: (d: BagDraft) => BagDraft) => setDraft(fn);
    const way = draft.way;

    // A pick-up's phone starts on the one the business has for them.
    const knownPhone = customer?.phone ?? customer?.signInPhone ?? null;
    useEffect(() => {
        if (!drafted || !knownPhone) return;
        /* eslint-disable-next-line react-hooks/set-state-in-effect -- filled once, never over a typed one */
        setDraft((d) =>
            d.address.phone?.trim()
                ? d
                : { ...d, address: { ...d.address, phone: knownPhone } },
        );
    }, [drafted, knownPhone]);

    // The quote: again whenever the bag, the way or the code changes.
    const bagPrint = JSON.stringify(items);
    useEffect(() => {
        if (!drafted || items.length === 0) return;
        let live = true;
        const timer = setTimeout(() => {
            void api
                .quote({
                    lines: [...items],
                    ...(way ? { fulfilment: way } : {}),
                    ...(draft.code ? { discountCode: draft.code } : {}),
                })
                .catch(() => null)
                .then((result) => {
                    if (!live) return;
                    if (result?.ok) {
                        setLoad({ kind: "ready", quote: result.data });
                        if (!way && result.data.fulfilment) {
                            const only = result.data.fulfilment;
                            change((d) => ({ ...d, way: only }));
                        }
                    } else {
                        setLoad({
                            kind: "error",
                            message: result?.message ?? SHOP_OFFLINE,
                        });
                    }
                });
        }, 150);
        return () => {
            live = false;
            clearTimeout(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the bag by value
    }, [bagPrint, way, draft.code, api, round, drafted, problem]);

    // A signed-in customer's last delivery, read out instead of typed.
    const askSaved =
        customer &&
        needsAddress(way) &&
        draft.saved === null &&
        addressBlank({ ...draft.address, phone: "" })
            ? api.savedAddress
            : undefined;
    useEffect(() => {
        if (!askSaved) return;
        let live = true;
        void askSaved()
            .catch(() => null)
            .then((result) => {
                if (!live) return;
                const found = result?.ok ? result.data : null;
                change((d) => {
                    if (d.saved !== null) return d;
                    if (!found || !addressBlank({ ...d.address, phone: "" }))
                        return { ...d, saved: "typing" };
                    const last = {
                        ...EMPTY_ADDRESS,
                        ...found,
                        phone: found.phone?.trim()
                            ? found.phone
                            : (d.address.phone ?? ""),
                    };
                    return {
                        ...d,
                        address: last,
                        saved:
                            addressLeft(last, addressBy, seller.country) ===
                            null
                                ? "shown"
                                : "typing",
                    };
                });
            });
        return () => {
            live = false;
        };
    }, [askSaved, addressBy, seller.country]);

    // Paid in the window: ask the server until it has placed the order.
    const confirmTries = paying.kind === "confirming" ? paying.tries : null;
    useEffect(() => {
        if (paying.kind !== "confirming" || confirmTries === null) return;
        if (confirmTries >= STANDING_POLL_TRIES) return;
        const started = paying.started;
        const timer = setTimeout(
            () => {
                void api
                    .standing(started.orderId)
                    .catch(() => null)
                    .then((result) => {
                        if (result?.ok && result.data.state !== "paying") {
                            writePendingCheckout(site, null);
                            if (
                                result.data.state === "placed" ||
                                result.data.state === "to-pay"
                            ) {
                                placed(started.orderId);
                                return;
                            }
                            setPaying({
                                kind: "ended",
                                title:
                                    result.data.state === "closed"
                                        ? "This checkout has closed"
                                        : "It sold out while you were paying",
                                body:
                                    result.data.message ??
                                    (result.data.state === "closed"
                                        ? "It wasn't paid in time, so nothing was ordered. Your bag is still here."
                                        : "Your money is on its way back. Your bag is still here."),
                            });
                            return;
                        }
                        setPaying({
                            kind: "confirming",
                            started,
                            tries: confirmTries + 1,
                        });
                    });
            },
            confirmTries === 0 ? 0 : STANDING_POLL_MS,
        );
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [confirmTries]);

    useEffect(
        () => () => {
            session.current?.close();
            session.current = null;
        },
        [],
    );

    function placed(orderId: string) {
        clearBag(site);
        writeBagDraft(site, EMPTY_DRAFT);
        router.push(orderConfirmationHref(orderId));
    }

    const quote = load.kind === "ready" ? load.quote : null;
    const chosen = quote?.ways.find((w) => w.type === way) ?? null;
    const addressNote = needsAddress(way)
        ? addressLeft(draft.address, addressBy, seller.country)
        : null;
    const phoneNote =
        way === "PICKUP" ? pickupPhoneNote(draft.address.phone) : null;
    // Said under the field only once something is typed; an empty one is
    // said beside the button, never as an error before they've started.
    const typedPhoneNote = draft.address.phone?.trim() ? phoneNote : null;
    const gstNote = underGst ? gstinProblem(gstin) : null;
    const pays =
        quote?.payments ??
        (quote ? [{ type: "ONLINE" as const, label: "Pay online" }] : []);
    const pay = payChosen(pays, draft.pay);
    const handover = pays.find((p) => p.type === "ON_HANDOVER") ?? null;
    const discount = quote?.discount ?? null;
    const applied =
        discount?.applied === true && discount.code === draft.code
            ? discount.code
            : null;
    const settled = draft.code === null || codeSettled(quote, draft.code);
    const codeNote =
        codeError ??
        (settled && draft.code && discount && !discount.applied
            ? discount.message
            : null);
    function applyCode() {
        const { code: next, error } = readCode(codeInput ?? draft.code ?? "");
        setCodeError(error);
        if (!next) return;
        setCodeInput(next);
        change((d) => ({ ...d, code: next }));
    }
    function removeCode() {
        setCodeInput("");
        setCodeError(null);
        change((d) => ({ ...d, code: null }));
    }
    const busy = paying.kind === "starting";
    const total = quote ? formatAmount(quote.total, quote.currency) : "";
    const held = busy
        ? null
        : (holdReason({
              quote,
              way,
              addressOk: addressNote === null,
              addressNote,
              payable: pay !== null,
          }) ?? (quote ? (phoneNote ?? gstNote) : null));
    const canPlace =
        !!quote &&
        quote.ready &&
        quote.fulfilment === way &&
        held === null &&
        pay !== null &&
        // A code just applied is priced before anything is paid.
        settled &&
        !busy;
    const ready =
        way === "PICKUP" &&
        visit.kind === "ready" &&
        visit.visit &&
        // The business's place is the pick-up's: a second location's
        // hours are never said for the first's.
        (!quote?.pickup ||
            sameAddress(visit.visit.address, quote.pickup.address))
            ? pickupReadyWords(
                  visit.visit.hours,
                  new Date(),
                  visit.visit.timezone,
                  visit.visit.closedDates ?? [],
              )
            : null;

    function launch(started: CheckoutStarted) {
        if (!started.payment) return;
        session.current?.close();
        const phone = draft.address.phone?.replace(/[\s()-]/g, "") ?? "";
        const opened = openCheckout({
            handoff: started.payment,
            business: businessName,
            description: `Order ${started.orderNumber}`,
            booker: {
                name:
                    [customer?.name, draft.address.name]
                        .map((n) => n?.trim() ?? "")
                        .find((n) => n !== "") ?? "",
                email: customer?.email ?? "",
                ...(phone ? { phone } : {}),
            },
            apiUrl,
        });
        session.current = opened;
        // Stripe's hosted Checkout leaves the page: the order is
        // remembered first, so the bag asks how it stands on the way back.
        if (leavesForProvider(started.payment)) {
            writePendingCheckout(site, started.orderId);
        }
        setPaying({ kind: "window", started, status: "open" });
        void opened.outcome.then((outcome) => {
            if (session.current !== opened) return;
            if (outcome === "paid") {
                writePendingCheckout(site, started.orderId);
                setPaying({ kind: "confirming", started, tries: 0 });
            } else {
                setPaying({ kind: "window", started, status: outcome });
            }
        });
    }

    async function place(who: SignedInCustomer | null = customer) {
        if (!quote || !way) return;
        if (!who) {
            // The code comes first: nothing is placed, nothing charged.
            pressed.current = true;
            setAskCode(true);
            code.current?.press();
            return;
        }
        pressed.current = false;
        if (!canPlace) return;
        const phone = draft.address.phone?.trim() ?? "";
        const gst = underGst ? gstinTidy(gstin) : "";
        const body: Omit<StartCheckout, "key"> = {
            lines: [...items],
            fulfilment: way,
            ...(needsAddress(way)
                ? { address: trimmed(draft.address, addressBy) }
                : {}),
            ...(way === "PICKUP" && phone ? { phone } : {}),
            ...(gst ? { gstin: gst } : {}),
            ...(whatsapp && whatsappOptIn ? { whatsappOptIn: true } : {}),
            ...(pay.type === "ON_HANDOVER" ? { payment: pay.type } : {}),
            ...(draft.note.trim() ? { notes: draft.note.trim() } : {}),
            ...(applied ? { discountCode: applied } : {}),
        };
        if (testRelease) {
            setStop(testStopLine({ total, count: bagCount(items) }));
            return;
        }
        const print = JSON.stringify({
            ...body,
            ...(body.notes ? { notes: notePrint(body.notes) } : {}),
        });
        const checkout =
            draft.checkout?.print === print
                ? draft.checkout
                : { print, key: checkoutKey() };
        if (checkout !== draft.checkout) change((d) => ({ ...d, checkout }));
        setPaying({ kind: "starting" });
        setProblem(null);
        const path = returnPathHere();
        const startWith = (key: string) =>
            api
                .start({
                    ...body,
                    key,
                    ...(source ? { source } : {}),
                    ...(path ? { returnPath: path } : {}),
                })
                .catch(() => ({
                    ok: false as const,
                    reason: "error" as const,
                    message: SHOP_OFFLINE,
                }));
        let result = await startWith(checkout.key);
        if (!result.ok && result.reason === "checkout-closed") {
            // The Stripe checkout this key started was cancelled or ran
            // out: the same bag starts once more, under a new key.
            const again = { print, key: checkoutKey() };
            change((d) => ({ ...d, checkout: again }));
            result = await startWith(again.key);
        }
        if (result.ok) {
            if (result.data.payment === null) {
                placed(result.data.orderId);
                return;
            }
            launch(result.data);
            return;
        }
        setPaying({ kind: "idle" });
        if (result.reason === "signed-out") {
            setCustomer(null);
            setAskCode(true);
            setProblem({
                reason: result.reason,
                message:
                    "Confirm your email again with a code to place your order.",
            });
            return;
        }
        setProblem(result);
    }

    if (!drafted) return <CheckoutSkeleton />;
    if (items.length === 0 && paying.kind === "idle") {
        return (
            <section className="max-w-site-content mx-auto w-full px-[var(--site-page-margin,20px)] py-[var(--site-section-padding,64px)]">
                <h1 className={shape.title}>Your bag is empty</h1>
                <p className="text-site-body mt-4 text-[16px]">
                    Add something from the shop, then check out here.
                </p>
                <a
                    href={withQrSource(shopHref, source)}
                    className={cn(shape.primary(), "mt-6")}
                >
                    Back to the shop
                </a>
            </section>
        );
    }
    if (load.kind === "loading" && paying.kind === "idle") {
        return <CheckoutSkeleton />;
    }

    const label = lookPlaceLabel({ pay: pay?.type ?? null, way, total, busy });
    const charge = chargeWords(pay?.type ?? null, way);
    const windowState =
        paying.kind === "window"
            ? paying.status
            : paying.kind === "confirming"
              ? "confirming"
              : null;
    const words = windowState
        ? payingWords(windowState, {
              handover: handover?.label ?? null,
              upi,
              redirect:
                  paying.kind === "window" &&
                  leavesForProvider(paying.started.payment),
          })
        : null;
    const again =
        paying.kind === "window" && paying.started.total
            ? `Pay ${formatAmount(paying.started.total, paying.started.currency)}`
            : null;
    const backToOrder = () => {
        writePendingCheckout(site, null);
        setPaying({ kind: "idle" });
        setRound((r) => r + 1);
    };
    const panel = look === "live" ? cn(shape.panel, "p-5") : undefined;

    // The order: lines, code, the way, the total and its GST.
    // Drawn twice (the phone's fold, the wide aside): `where` keeps ids apart.
    const summary = (where: string) =>
        quote ? (
            <>
                <ul className="mt-3 text-[15px]">
                    {quote.lines
                        .filter((l) => l.state !== "gone")
                        .map((l) => (
                            <li
                                key={lineKey(l)}
                                data-checkout-line=""
                                className={cn(
                                    "border-site-border flex gap-3 border-b py-3",
                                    look
                                        ? "items-start"
                                        : "items-center border-dotted",
                                )}
                            >
                                {l.image ? (
                                    <img
                                        src={l.image.url}
                                        alt=""
                                        width={look ? 56 : 48}
                                        height={look ? 56 : 48}
                                        {...siteImage("below", {
                                            src: l.image.url,
                                            sizes: look ? "56px" : "48px",
                                        })}
                                        className={cn(
                                            "rounded-site-photo shrink-0 object-cover",
                                            look ? "size-14" : "size-12",
                                        )}
                                    />
                                ) : null}
                                {look ? (
                                    // A look's line (Checkout A): the name, its
                                    // option and how many, one under another.
                                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                        <span className="block font-semibold">
                                            {l.name}
                                        </span>
                                        {l.variantTitle ? (
                                            <span className="text-site-muted block text-[14px]">
                                                {l.variantTitle}
                                            </span>
                                        ) : null}
                                        <span className="text-site-muted block text-[14px] tabular-nums">
                                            Qty {l.quantity}
                                        </span>
                                    </span>
                                ) : (
                                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                        {l.quantity} × {l.name}
                                        {l.variantTitle
                                            ? `, ${l.variantTitle.toLowerCase()}`
                                            : ""}
                                    </span>
                                )}
                                <span className="tabular-nums">
                                    {formatAmount(l.amount, quote.currency)}
                                </span>
                            </li>
                        ))}
                </ul>
                {applied ? null : (
                    <CodeField
                        site={`${ids}-${where}`}
                        open={codeOpen || draft.code !== null}
                        onOpen={() => setCodeOpen(true)}
                        value={codeInput ?? draft.code ?? ""}
                        onChange={(v) => {
                            setCodeInput(v);
                            setCodeError(null);
                        }}
                        onApply={applyCode}
                        checking={!settled}
                        applied={null}
                        note={codeNote}
                    />
                )}
                <dl className="text-[15px]">
                    {look ? (
                        // What the lines come to, before a code and the way
                        // (Checkout A's sum rows).
                        <div className="border-site-border flex gap-3 border-b py-3">
                            <dt className="flex-1">Subtotal</dt>
                            <dd className="tabular-nums">
                                {formatAmount(quote.subtotal, quote.currency)}
                            </dd>
                        </div>
                    ) : null}
                    {applied && discount?.applied ? (
                        <div className="border-site-border flex gap-3 border-b border-dotted py-3">
                            <dt className="flex flex-1 items-baseline gap-3">
                                Code {discount.code}
                                <button
                                    type="button"
                                    onClick={removeCode}
                                    aria-label={`Remove code ${discount.code}`}
                                    className={cn(shape.link, "text-[13.5px]")}
                                >
                                    Remove
                                </button>
                            </dt>
                            <dd className="tabular-nums">
                                −{formatAmount(discount.amount, quote.currency)}
                            </dd>
                        </div>
                    ) : null}
                    {chosen ? (
                        <div className="border-site-border flex gap-3 border-b border-dotted py-3">
                            <dt className="flex-1">{chosen.label}</dt>
                            <dd className="tabular-nums">
                                {chosen.fee
                                    ? formatAmount(chosen.fee, quote.currency)
                                    : "Free"}
                            </dd>
                        </div>
                    ) : null}
                    <div className="flex items-baseline gap-3 pt-4">
                        <dt className="flex-1 text-[17px] font-semibold">
                            Total
                        </dt>
                        <dd
                            data-checkout-total=""
                            className="font-site-heading text-[calc(1.75rem*var(--site-heading-scale,1))] tabular-nums"
                        >
                            {total}
                        </dd>
                    </div>
                </dl>
                {quote.gst ? (
                    <p className="text-site-body mt-1 text-[13.5px]">
                        Includes {formatAmount(quote.gst, quote.currency)}{" "}
                        {taxWordOf(seller)}.
                    </p>
                ) : null}
            </>
        ) : null;

    // Step 3's foot: what paying says, or the button. Every failure sits
    // above the button that failed, in the site's error colour.
    const payFoot = words ? (
        <div
            role={words.problem ? "alert" : "status"}
            data-paying={windowState ?? ""}
            className="mt-5"
        >
            {words.problem ? (
                <div className={destructiveAlertClasses}>
                    <p className="text-[15px] font-semibold">{words.title}</p>
                    <p className="mt-1 leading-normal">{words.body}</p>
                </div>
            ) : (
                <div
                    className={cn(
                        "grid justify-items-center gap-2 px-4 py-7 text-center",
                        shape.panel,
                    )}
                >
                    <span className="text-site-fg">
                        <LookIcon
                            name={windowState === "open" ? "lock" : "clock"}
                            look={look}
                            size={32}
                        />
                    </span>
                    <p className="text-site-fg text-[17px] font-semibold">
                        {words.title}
                    </p>
                    <p className="text-site-body max-w-[42ch] text-[14.5px] leading-normal">
                        {words.body}
                    </p>
                    {paying.kind === "window" && paying.status === "open" ? (
                        <button
                            type="button"
                            onClick={() => launch(paying.started)}
                            className={shape.link}
                        >
                            The window didn't open? Open it again
                        </button>
                    ) : null}
                    {paying.kind === "confirming" &&
                    paying.tries >= STANDING_POLL_TRIES ? (
                        <span className="flex flex-wrap justify-center gap-x-5">
                            <button
                                type="button"
                                onClick={() =>
                                    setPaying({ ...paying, tries: 0 })
                                }
                                className={shape.link}
                            >
                                Check again
                            </button>
                            <button
                                type="button"
                                onClick={backToOrder}
                                className={shape.link}
                            >
                                Back to your order
                            </button>
                        </span>
                    ) : null}
                </div>
            )}
            {paying.kind === "window" && paying.status !== "open" && again ? (
                <div className="mt-4 grid gap-3">
                    <button
                        type="button"
                        onClick={() => launch(paying.started)}
                        className={cn(shape.primary(), "min-h-14 w-full")}
                    >
                        <LookIcon name="lock" look={look} size={18} />
                        {again}
                    </button>
                    {paying.status === "failed" ? (
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                            {handover ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        change((d) => ({
                                            ...d,
                                            pay: "ON_HANDOVER",
                                        }));
                                        setPaying({ kind: "idle" });
                                    }}
                                    className={shape.outline}
                                >
                                    {handover.label} instead
                                </button>
                            ) : null}
                            <ReachLinks reach={reach} />
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    ) : paying.kind === "ended" ? (
        <div role="alert" data-paying="ended" className="mt-5 grid gap-3">
            <div className={destructiveAlertClasses}>
                <p className="text-[15px] font-semibold">{paying.title}</p>
                <p className="mt-1 leading-normal">{paying.body}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <button
                    type="button"
                    onClick={backToOrder}
                    className={shape.outline}
                >
                    Back to your order
                </button>
                <ReachLinks reach={reach} />
            </div>
        </div>
    ) : (
        <div className="mt-5">
            {problem ? (
                <div role="alert" className="mb-3 grid gap-2">
                    <p className={destructiveAlertClasses}>{problem.message}</p>
                    {problem.reason === "payments-down" ? (
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                            {handover && pay?.type !== "ON_HANDOVER" ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        change((d) => ({
                                            ...d,
                                            pay: "ON_HANDOVER",
                                        }));
                                        setProblem(null);
                                    }}
                                    className={shape.outline}
                                >
                                    {handover.label} instead
                                </button>
                            ) : null}
                            <ReachLinks reach={reach} />
                        </div>
                    ) : null}
                </div>
            ) : null}
            {held && !problem ? (
                <p
                    id={`${ids}-held`}
                    className="text-site-fg mb-3 text-[14px] font-semibold"
                >
                    {held}
                </p>
            ) : null}
            <button
                type="button"
                onClick={() => void place()}
                disabled={!canPlace && !!customer}
                aria-busy={busy || undefined}
                aria-describedby={held ? `${ids}-held` : undefined}
                data-site-primary=""
                data-place-order=""
                className={cn(
                    shape.primary(!canPlace && !!customer),
                    "min-h-14 w-full text-[16.5px]",
                )}
            >
                {pay?.type !== "ON_HANDOVER" && total ? (
                    <LookIcon name="lock" look={look} size={18} />
                ) : null}
                {label}
            </button>
            {charge ? (
                <p className="text-site-body mt-3 text-center text-[13.5px] leading-normal">
                    {charge}
                </p>
            ) : null}
        </div>
    );

    const wayDone =
        !!quote && !!way && quote.fulfilment === way && !addressNote;
    const youDone = !!customer && !phoneNote && !gstNote;

    return (
        <section
            data-look-checkout={look ?? "classic"}
            className="max-w-site-content mx-auto w-full px-[var(--site-page-margin,20px)] pb-[var(--site-section-padding,64px)] pt-10"
        >
            <h1
                className={cn(
                    shape.title,
                    // Set left in every look (Checkout A), over the steps.
                    look && "min-[700px]:text-left",
                )}
            >
                {CHECKOUT_TITLE}
            </h1>

            {/* A phone's order: one line at the top, opened to read it. */}
            {quote ? (
                <details
                    data-order-fold=""
                    className={cn("mt-5 px-4 min-[1000px]:hidden", shape.panel)}
                >
                    <summary className="text-site-fg flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
                        <span>
                            Your order, {bagCount(items)}{" "}
                            {bagCount(items) === 1 ? "item" : "items"}
                        </span>
                        <span className="tabular-nums">{total}</span>
                    </summary>
                    <div className="pb-4">
                        {summary("fold")}
                        <button
                            type="button"
                            onClick={openBag}
                            className={cn(shape.link, "text-[13.5px]")}
                        >
                            Edit bag
                        </button>
                    </div>
                </details>
            ) : null}

            <div className="mt-8 grid gap-12 min-[1000px]:mt-10 min-[1000px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] min-[1000px]:items-start min-[1000px]:gap-16">
                <div className="grid min-w-0 gap-10 min-[700px]:gap-12">
                    {/* 1 · How should it reach you? Asked once, here. */}
                    <section aria-labelledby={`${ids}-way`} className={panel}>
                        <StepHead
                            id={`${ids}-way`}
                            n={1}
                            done={wayDone}
                            look={look}
                        >
                            How should it reach you?
                        </StepHead>
                        {load.kind === "error" ? (
                            <div className="mt-4">
                                <p
                                    role="alert"
                                    className={destructiveAlertClasses}
                                >
                                    {load.message}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setLoad({ kind: "loading" });
                                        setRound((r) => r + 1);
                                    }}
                                    className={shape.link}
                                >
                                    Try again
                                </button>
                                <ReachLinks reach={reach} />
                            </div>
                        ) : !quote ? null : quote.ways.length === 0 ? (
                            <p className="text-site-body mt-4 text-[15px]">
                                These can't be ordered together. Take one out of
                                your bag to see how the rest can reach you.
                            </p>
                        ) : (
                            <div
                                role="radiogroup"
                                aria-label="Pick-up or delivery"
                                className="mt-5 grid gap-3"
                            >
                                {quote.ways.map((w) => {
                                    const on = way === w.type;
                                    const pickup = w.type === "PICKUP";
                                    return (
                                        <button
                                            key={w.type}
                                            type="button"
                                            role="radio"
                                            aria-checked={on}
                                            onClick={() =>
                                                change((d) => ({
                                                    ...d,
                                                    way: w.type,
                                                }))
                                            }
                                            className={shape.choice(on)}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={shape.dot(on)}
                                            >
                                                {on ? (
                                                    <span className="bg-site-fg size-2.5 rounded-full" />
                                                ) : null}
                                            </span>
                                            <span className="grid min-w-0 flex-1 gap-0.5">
                                                <span className="flex gap-3 text-[16px] font-semibold">
                                                    <span className="flex-1">
                                                        {w.label}
                                                    </span>
                                                    <span className="tabular-nums">
                                                        {w.fee
                                                            ? formatAmount(
                                                                  w.fee,
                                                                  quote.currency,
                                                              )
                                                            : "Free"}
                                                    </span>
                                                </span>
                                                {pickup && quote.pickup ? (
                                                    <span className="text-site-body text-[13.5px] [overflow-wrap:anywhere]">
                                                        {quote.pickup.address}
                                                    </span>
                                                ) : !pickup &&
                                                  w.fee &&
                                                  quote.freeDelivery?.over ? (
                                                    <span className="text-site-body text-[13.5px]">
                                                        Free over{" "}
                                                        {formatAmount(
                                                            quote.freeDelivery
                                                                .over,
                                                            quote.currency,
                                                        )}
                                                    </span>
                                                ) : null}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                        {quote && way === "PICKUP" && quote.pickup ? (
                            <p
                                data-pickup-ready=""
                                className="text-site-body mt-3 min-h-6 text-[15px] leading-relaxed"
                            >
                                {ready ? (
                                    <span className="text-site-fg font-semibold">
                                        {ready}{" "}
                                    </span>
                                ) : null}
                                At {quote.pickup.address}.{" "}
                                {/* No "we'll email you": the quote doesn't say whether the business can send email. */}
                                {!ready && quote.pickup.hours
                                    ? `Open ${quote.pickup.hours}.`
                                    : null}
                            </p>
                        ) : null}
                        {quote && needsAddress(way) ? (
                            <fieldset className="mt-6">
                                <legend className={shape.label}>
                                    Deliver to
                                </legend>
                                <div className="mt-2">
                                    {askSaved ? (
                                        <p
                                            role="status"
                                            className="text-site-body text-sm"
                                        >
                                            Looking for your last address…
                                        </p>
                                    ) : draft.saved === "shown" ? (
                                        <SavedAddress
                                            address={draft.address}
                                            onDifferent={() =>
                                                change((d) => ({
                                                    ...d,
                                                    address: {
                                                        ...EMPTY_ADDRESS,
                                                        phone:
                                                            d.address.phone ??
                                                            "",
                                                    },
                                                    saved: "typing",
                                                }))
                                            }
                                        />
                                    ) : (
                                        <AddressFields
                                            site={site}
                                            address={draft.address}
                                            onChange={(
                                                    name: keyof DeliveryAddress,
                                                ) =>
                                                (value: string) =>
                                                    change((d) => ({
                                                        ...d,
                                                        address: {
                                                            ...d.address,
                                                            [name]: value,
                                                        },
                                                    }))
                                                }
                                        />
                                    )}
                                </div>
                            </fieldset>
                        ) : null}
                    </section>

                    {/* 2 · Your details: the code for every email. */}
                    <section aria-labelledby={`${ids}-you`} className={panel}>
                        <StepHead
                            id={`${ids}-you`}
                            n={2}
                            done={youDone}
                            look={look}
                        >
                            Your details
                        </StepHead>
                        <div className="mt-5 grid gap-5">
                            {customer ? (
                                <p
                                    data-ordering-as=""
                                    className="text-site-fg flex flex-wrap items-center gap-x-3 text-[15.5px]"
                                >
                                    <span className="min-w-0 [overflow-wrap:anywhere]">
                                        Ordering as{" "}
                                        <b className="font-semibold">
                                            {customer.name?.trim()
                                                ? customer.name.trim()
                                                : customer.email}
                                        </b>
                                        {customer.name?.trim() &&
                                        customer.email ? (
                                            <span className="text-site-body">
                                                {" "}
                                                · {customer.email}
                                            </span>
                                        ) : null}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setCustomer(null)}
                                        className={shape.link}
                                    >
                                        Not you?
                                    </button>
                                </p>
                            ) : (
                                <div>
                                    <InlineCode
                                        ids={ids}
                                        options={account.options}
                                        api={account.signIn}
                                        handle={code}
                                        shape={bookStyles(look)}
                                        askName
                                        onSignedIn={(who) => {
                                            setCustomer(who);
                                            setAskCode(false);
                                            setProblem(null);
                                            // Pay was pressed before the
                                            // code: it carries on by itself.
                                            if (pressed.current) {
                                                void place(who);
                                            }
                                        }}
                                    />
                                    {askCode ? (
                                        <p
                                            role="status"
                                            className="text-site-fg mt-2 text-[14px] font-semibold"
                                        >
                                            Enter the code we sent to place your
                                            order.
                                        </p>
                                    ) : null}
                                </div>
                            )}
                            {way === "PICKUP" ? (
                                <div>
                                    <label
                                        htmlFor={`${ids}-handover-phone`}
                                        className="block text-[13.5px] font-medium"
                                    >
                                        Phone
                                        <span aria-hidden="true"> *</span>
                                    </label>
                                    <SitePhoneInput
                                        id={`${ids}-handover-phone`}
                                        className="mt-1.5"
                                        box={shape.field}
                                        required
                                        value={draft.address.phone ?? ""}
                                        onValueChange={(value) =>
                                            change((d) => ({
                                                ...d,
                                                address: {
                                                    ...d.address,
                                                    phone: value,
                                                },
                                            }))
                                        }
                                        invalid={typedPhoneNote !== null}
                                        describedBy={`${ids}-handover-phone-note`}
                                    />
                                    <p
                                        id={`${ids}-handover-phone-note`}
                                        className={cn(
                                            "mt-1.5 text-[13.5px]",
                                            typedPhoneNote
                                                ? "text-site-fg font-medium"
                                                : "text-site-body",
                                        )}
                                    >
                                        {typedPhoneNote ??
                                            `${businessName} calls this number if your order is held up.`}
                                    </p>
                                </div>
                            ) : null}
                            {underGst ? (
                                <div className="border-site-border border-y">
                                    <button
                                        type="button"
                                        aria-expanded={gstOpen}
                                        aria-controls={`${ids}-gst`}
                                        onClick={() => setGstOpen((o) => !o)}
                                        className="text-site-fg flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 text-left text-[15px] font-semibold"
                                    >
                                        Buying for a business? Add your GSTIN
                                        <span aria-hidden="true">
                                            {gstOpen ? "−" : "+"}
                                        </span>
                                    </button>
                                    {gstOpen ? (
                                        <div id={`${ids}-gst`} className="pb-4">
                                            <label
                                                htmlFor={`${ids}-gstin`}
                                                className="block text-[13.5px] font-medium"
                                            >
                                                GSTIN{" "}
                                                <span className="text-site-body font-normal">
                                                    (optional)
                                                </span>
                                            </label>
                                            <input
                                                id={`${ids}-gstin`}
                                                type="text"
                                                autoComplete="off"
                                                spellCheck={false}
                                                maxLength={20}
                                                value={gstin}
                                                aria-invalid={!!gstNote}
                                                aria-describedby={
                                                    gstNote
                                                        ? `${ids}-gstin-note`
                                                        : `${ids}-gstin-hint`
                                                }
                                                onChange={(e) =>
                                                    setGstin(
                                                        e.target.value.toUpperCase(),
                                                    )
                                                }
                                                className={cn(
                                                    shape.field,
                                                    "mt-1.5 uppercase",
                                                )}
                                            />
                                            {gstNote ? (
                                                <p
                                                    id={`${ids}-gstin-note`}
                                                    className="text-site-fg mt-1.5 text-sm font-medium"
                                                >
                                                    {gstNote}
                                                </p>
                                            ) : (
                                                <p
                                                    id={`${ids}-gstin-hint`}
                                                    className="text-site-body mt-1.5 text-[13.5px]"
                                                >
                                                    It prints on this order's
                                                    invoice.
                                                </p>
                                            )}
                                        </div>
                                    ) : null}
                                </div>
                            ) : null}
                            <label className="block text-[14px] font-semibold">
                                A note for {businessName}{" "}
                                <span className="text-site-body font-normal">
                                    (optional)
                                </span>
                                <textarea
                                    rows={2}
                                    maxLength={MAX_ORDER_NOTE}
                                    value={draft.note}
                                    onChange={(e) =>
                                        change((d) => ({
                                            ...d,
                                            note: e.target.value,
                                        }))
                                    }
                                    placeholder="A gift message, a delivery time, anything"
                                    className={cn(
                                        shape.field,
                                        "mt-1.5 h-auto min-h-20 resize-y py-3 font-normal",
                                    )}
                                />
                            </label>
                            {whatsapp ? (
                                <WhatsappOptIn
                                    id={`${ids}-whatsapp`}
                                    checked={whatsappOptIn}
                                    onChange={setWhatsappOptIn}
                                />
                            ) : null}
                        </div>
                    </section>

                    {/* 3 · How you'll pay, then the one filled button. */}
                    <section aria-labelledby={`${ids}-pay`} className={panel}>
                        <StepHead
                            id={`${ids}-pay`}
                            n={3}
                            done={false}
                            look={look}
                        >
                            How you'll pay
                        </StepHead>
                        {quote && pays.length > 1 ? (
                            <div
                                role="radiogroup"
                                aria-label="How you'll pay"
                                className="mt-5 grid gap-3"
                            >
                                {pays.map((p) => {
                                    const on = pay?.type === p.type;
                                    return (
                                        <button
                                            key={p.type}
                                            type="button"
                                            role="radio"
                                            aria-checked={on}
                                            disabled={paying.kind !== "idle"}
                                            onClick={() =>
                                                change((d) => ({
                                                    ...d,
                                                    pay: p.type,
                                                }))
                                            }
                                            className={shape.choice(on)}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={shape.dot(on)}
                                            >
                                                {on ? (
                                                    <span className="bg-site-fg size-2.5 rounded-full" />
                                                ) : null}
                                            </span>
                                            <span className="grid gap-0.5">
                                                <span className="text-[16px] font-semibold">
                                                    {p.label}
                                                </span>
                                                <span className="text-site-body text-[13.5px]">
                                                    {p.type === "ONLINE"
                                                        ? "In a secure payment window. Your card never reaches this page."
                                                        : way === "PICKUP"
                                                          ? "At the counter when you pick it up"
                                                          : "When it's delivered"}
                                                </span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        ) : quote && pays[0] ? (
                            <p className="text-site-body mt-4 text-[15px]">
                                {pays[0].label}.
                            </p>
                        ) : null}
                        {payFoot}
                        <SoldByLine
                            line={soldBy}
                            className="text-site-muted mt-4"
                        />
                    </section>
                </div>

                {/* A desk's order, held in view beside the steps. */}
                <aside
                    aria-labelledby={`${ids}-order`}
                    className={cn(
                        "hidden min-w-0 p-6 min-[1000px]:sticky min-[1000px]:top-24 min-[1000px]:block",
                        // A card in every look (Checkout A); Classic's panel.
                        look
                            ? "border-site-border bg-site-surface rounded-site-s border"
                            : shape.panel,
                    )}
                >
                    <div className="flex items-center justify-between gap-3">
                        <h2
                            id={`${ids}-order`}
                            className={
                                look
                                    ? cn(CHECKOUT_TYPE[look], CHECKOUT_ORDER)
                                    : bookStyles(look).heading
                            }
                        >
                            Your order
                        </h2>
                        <button
                            type="button"
                            onClick={openBag}
                            className={cn(shape.link, "text-[13.5px]")}
                        >
                            Edit bag
                        </button>
                    </div>
                    {summary("aside")}
                </aside>
            </div>

            <TestReleaseStopSheet
                open={stop !== null}
                live={stop ?? ""}
                nothing="ordered"
                back="Back to your order"
                onClose={() => setStop(null)}
            />
        </section>
    );
}
