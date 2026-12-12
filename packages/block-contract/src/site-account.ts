/**
 * The customer account's look (KTD-8 of the layout-library plan): site
 * style, like the header and footer layouts (`site-chrome.ts`). Stored as
 * `SiteStyle.account`, ABSENT until the owner picks something, so every
 * style saved before it is unchanged and a site that chose nothing draws
 * today's account byte for byte. The whole account still sits behind
 * `SITE_ACCOUNT_AREA`.
 *
 * Free on every plan (KTD-6b): `paidStyleParts` never reads it.
 */

/**
 * The account's layouts, as the 5 Dec account boards draw them:
 * - `menu`: a side menu on a desk, home as today's stacked cards.
 * - `tabs`: the tabs in a row under the header, one column, at every width.
 * - `overview`: the side menu, and home as an overview of cards under one
 *   line of what changed, one alert at a time (the recommended one).
 * A phone has the tabs in a bar at its foot in every layout.
 */
export const ACCOUNT_LAYOUTS = ["menu", "tabs", "overview"] as const;
export type AccountLayout = (typeof ACCOUNT_LAYOUTS)[number];

/**
 * The sign-in page's layouts:
 * - `plain`: the form in the account's column (today's page).
 * - `beside`: the form beside the site's own photograph; on a phone, and
 *   with no photograph, the form alone.
 */
export const SIGN_IN_LAYOUTS = ["plain", "beside"] as const;
export type SignInLayout = (typeof SIGN_IN_LAYOUTS)[number];

export interface SiteAccountStyle {
    layout?: AccountLayout;
    signIn?: SignInLayout;
}

export type ParsedAccount =
    | { ok: true; account: SiteAccountStyle | undefined }
    | { ok: false; field: string; message: string };

/**
 * A stored or sent `account`, checked against the closed lists. Null or
 * absent, or an empty object, is no account style (`undefined`), so it is
 * never written out. Keys it doesn't know are dropped.
 */
export function parseAccount(input: unknown): ParsedAccount {
    if (input === undefined || input === null) {
        return { ok: true, account: undefined };
    }
    if (typeof input !== "object" || Array.isArray(input)) {
        return {
            ok: false,
            field: "account",
            message: "style.account must be an object",
        };
    }
    const raw = input as Record<string, unknown>;
    const account: SiteAccountStyle = {};
    if (raw.layout !== undefined && raw.layout !== null) {
        if (!(ACCOUNT_LAYOUTS as readonly unknown[]).includes(raw.layout)) {
            return {
                ok: false,
                field: "account.layout",
                message: "Choose one of the account layouts offered",
            };
        }
        account.layout = raw.layout as AccountLayout;
    }
    if (raw.signIn !== undefined && raw.signIn !== null) {
        if (!(SIGN_IN_LAYOUTS as readonly unknown[]).includes(raw.signIn)) {
            return {
                ok: false,
                field: "account.signIn",
                message: "Choose one of the sign-in layouts offered",
            };
        }
        account.signIn = raw.signIn as SignInLayout;
    }
    return {
        ok: true,
        account: Object.keys(account).length > 0 ? account : undefined,
    };
}

/**
 * A published style's `account` for the renderer: what this build knows,
 * else none (today's account). Never throws.
 */
export function accountOf(value: unknown): SiteAccountStyle | undefined {
    const parsed = parseAccount(value);
    return parsed.ok ? parsed.account : undefined;
}
