import type { ChromeWords } from "@saroh/block-contract";
import type { ReactNode } from "react";

import type { SiteSession } from "../look-chrome";
import type { SiteContact } from "../site-footer-contact";
import type { SiteHeaderAction, SiteNavItem } from "../site-header-menu";

// The props apart from the registry (`chrome.ts`), so a look's header or
// footer imports them without importing the registry that imports it.

/**
 * A gym look's own header and footer (DEC-317): each board draws its own
 * (its wordmark, menu, Sign in and main button; its footer's columns and
 * copyright line), so a look names its components here and the site's
 * chrome hands them the same facts it gives the house header and footer
 * (`look-header.tsx`, `site-footer.tsx`). None named: the house chrome,
 * dressed by the look's sheet.
 */
export interface LookHeaderProps {
    name: string;
    homeHref: string;
    /** The menu, each address prefixed, "Visit us" among them. */
    items: SiteNavItem[];
    /** The site's main action, in the merchant's words; none: no button. */
    action: SiteHeaderAction | null;
    logo: string | null;
    /** The bag and the account entry, the site's own controls. */
    bag?: ReactNode;
    account?: ReactNode;
    /** The phone menu: its button, and the dialog it opens. */
    menu: ReactNode;
    basePath: string;
    words?: ChromeWords;
    /** The business's town, where the look's board sets it by the name. */
    town?: string | null;
}

/**
 * What a look's footer must keep, whatever its layout: `data-site-footer`
 * on the element, the facts under `id={VISIT_US_ID}` (the header's "Visit
 * us" lands there), `closing` (the credit and Report), Cookie choices when
 * `cookieChoices`, the policy pages and `owner` (Sold by).
 */
export interface LookFooterProps {
    name: string;
    /** The business's one line, or its own written block. */
    line: ReactNode;
    block: ReactNode;
    contact: SiteContact | null;
    session: SiteSession | null;
    basePath: string;
    navigation: readonly { label: string; href: string }[];
    policies: readonly { label: string; href: string }[];
    action: { label: string; href: string } | null;
    words?: ChromeWords;
    now?: Date;
    closing: ReactNode;
    cookieChoices: boolean;
    owner: ReactNode;
}
