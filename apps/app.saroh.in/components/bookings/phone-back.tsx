import { IntentLink } from "@saroh/ui/intent-link";
import { ChevronLeft } from "lucide-react";

/**
 * A sub-page's way back on a phone (FD-VG2-5-Customise, FD-VG2-5-Settings:
 * "‹ Check-in" in the top bar), in place of the tab strips the desk shows
 * above it. Hidden from 760px up, where the strips are.
 */
export function PhoneBack({ href, label }: { href: string; label: string }) {
    return (
        <IntentLink
            href={href}
            data-ph-unmask=""
            className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-md pr-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-[760px]:hidden"
        >
            <ChevronLeft aria-hidden className="size-5" />
            {label}
        </IntentLink>
    );
}

/** Desk only: the strips a phone trades for {@link PhoneBack}. */
export const DESK_ONLY = "max-[759px]:hidden";
