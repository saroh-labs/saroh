import { Button } from "@saroh/ui/button";
import { IconButton } from "@saroh/ui/icon-button";
import { IntentLink } from "@saroh/ui/intent-link";
import { Notice } from "@saroh/ui/notice";
import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import { ViewerDate } from "@/components/shared/dates/viewer-date";
import type { BillingAccessView } from "@/lib/billing/access";
import { plansShown } from "@/lib/saroh-billing/plans-shown";
import type { TokenBanner } from "@/lib/saroh-billing/token-view";

/** Where Pay now goes: Plan and billing, opened on the payment that's due. */
export const PAY_DUE_HREF = "/settings/billing#pay-due";

/** Where Set up autopay goes: Plan and billing, its setup open. */
export const SET_UP_HREF = "/settings/billing#set-up-autopay";

type Props =
    | { due: BillingAccessView["paymentDue"] | undefined }
    /**
     * Saroh's own bills (U11, board 7): why, in the words built for it.
     * `at`: full width under the top bar (desk), or an inset card at the
     * top of the page (phone); the shell draws both, each shown at its width.
     */
    | (TokenBanner & { at: "desk" | "phone" });

/**
 * A renewal that wasn't paid (DEC-210): the card or autopay it was paid
 * with failed, so the payment is due, and the plan stays until the date,
 * then Free. Shown above every page, first of the plan banners, with Pay
 * now. Nothing when nothing is due, the role can't read billing, or plans
 * aren't shown (DEC-136).
 */
export function PaymentDueBanner(props: Props) {
    if (!plansShown()) return null;
    if ("why" in props) return <BillBanner {...props} />;
    const { due } = props;
    if (!due) return null;
    return (
        <Notice
            tone="warning"
            layout="banner"
            // Saroh's words and plan name; the date's digits stay hidden.
            data-ph-unmask=""
            align="center"
        >
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
                <p className="min-w-0 flex-[1_1_320px] text-pretty text-[13px] leading-normal text-foreground">
                    <span className="font-semibold">
                        Your payment for {due.planName} didn&rsquo;t go through
                    </span>
                    . The card or autopay it was paid with failed. Pay by{" "}
                    <ViewerDate iso={due.dueBy} /> to keep {due.planName}. After
                    that you move to Free, and everything you made is kept.
                </p>
                <Button asChild size="sm" className="shrink-0">
                    <IntentLink href={PAY_DUE_HREF}>Pay now</IntentLink>
                </Button>
            </div>
        </Notice>
    );
}

/**
 * A Saroh bill's banner (billing map U11, board 7), one `why` at a time:
 * `failed` (the only one that says a payment didn't go through), a bill to
 * pay, a bill due, the packs bill, or what autopay needs (a higher limit,
 * a card expiring). "Attention", never an error: paying on time by link is
 * how some businesses pay.
 */
function BillBanner({
    why,
    words,
    action,
    at,
}: TokenBanner & { at: "desk" | "phone" }) {
    const href = action === "pay" ? PAY_DUE_HREF : SET_UP_HREF;
    // On Plan and billing itself a plain hash link fires hashchange, which opens the sheet.
    const here = usePathname() === href.split("#")[0];
    const closed = useClosed(why === "cardExpiring" ? words : null);
    if (closed.gone) return null;
    return (
        <Notice
            tone="warning"
            layout={at === "desk" ? "banner" : "card"}
            data-ph-unmask=""
            align="center"
            data-why={why}
            className={
                at === "desk" ? "max-desk:hidden" : "mx-4 mt-3 desk:hidden"
            }
        >
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
                {/* The tone's own red words (board 7), not ink. */}
                <p className="min-w-0 flex-[1_1_240px] text-pretty text-[13px] font-semibold leading-normal">
                    {words}
                </p>
                <Button
                    asChild
                    size="sm"
                    className="shrink-0 max-sm:min-h-11 max-sm:w-full"
                >
                    {here ? (
                        <a href={`#${href.split("#")[1]}`}>
                            {action === "pay" ? "Pay now" : "Set up autopay"}
                        </a>
                    ) : (
                        <IntentLink href={href}>
                            {action === "pay" ? "Pay now" : "Set up autopay"}
                        </IntentLink>
                    )}
                </Button>
                {closed.close ? (
                    <IconButton
                        label="Close"
                        size="sm"
                        variant="ghost"
                        className="shrink-0"
                        icon={<X />}
                        onClick={closed.close}
                    />
                ) : null}
            </div>
        </Notice>
    );
}

const CLOSED_PREFIX = "saroh:billing:banner-closed:";
const CLOSED_EVENT = "saroh:billing:banner-closed";

/** The storage key for a closable banner's words, or null when it can't be closed. */
export function closedKey(words: string | null): string | null {
    return words ? CLOSED_PREFIX + words : null;
}

/**
 * The card-expiry banner, once closed, stays closed on this device. Keyed
 * by its words, which carry the renewal date, so a later expiry shows
 * again. A per-viewer convenience: browser storage, and the banner still
 * draws (and closes for this visit) when storage refuses.
 * shortcut: per device, not per account; move to the API if owners ask
 * for it to follow them across devices.
 */
function useClosed(words: string | null) {
    const key = closedKey(words);
    const [here, setHere] = useState(false);
    const kept = useSyncExternalStore(
        subscribeClosed,
        () => (key ? readClosed(key) : false),
        () => false,
    );
    if (!key) return { gone: false, close: null };
    return {
        gone: kept || here,
        close: () => {
            try {
                window.localStorage.setItem(key, "1");
                window.dispatchEvent(new Event(CLOSED_EVENT));
            } catch {
                setHere(true);
            }
        },
    };
}

function readClosed(key: string): boolean {
    try {
        return window.localStorage.getItem(key) === "1";
    } catch {
        return false;
    }
}

function subscribeClosed(change: () => void) {
    window.addEventListener(CLOSED_EVENT, change);
    window.addEventListener("storage", change);
    return () => {
        window.removeEventListener(CLOSED_EVENT, change);
        window.removeEventListener("storage", change);
    };
}
