"use client";

import type {
    AccountLayout,
    SignInLayout,
    SiteAccountStyle,
} from "@saroh/block-contract";
import { ACCOUNT_LAYOUTS, lookFrame } from "@saroh/block-contract";
import { AccountFixturePreview } from "@saroh/site-blocks";

import type { SiteStyle } from "@/lib/sites/style";
import { withAccount } from "@/lib/sites/style";
import type { BrandChoice } from "./brand-choice-cards";
import { BrandChoiceCards, BrandRow } from "./brand-choice-cards";

export const ACCOUNT_LAYOUT_NAMES: Record<AccountLayout, string> = {
    menu: "Side menu",
    tabs: "Tabs along the top",
    overview: "Overview",
};

export const SIGN_IN_NAMES: Record<SignInLayout, string> = {
    plain: "Form only",
    beside: "Beside your photo",
};

/** "Overview, sign-in beside your photo", or today's. */
export function accountLine(style: SiteStyle): string {
    const { layout, signIn } = style.account ?? {};
    const first = layout ? ACCOUNT_LAYOUT_NAMES[layout] : "As it is now";
    return signIn === "beside" ? `${first}, sign-in beside your photo` : first;
}

/**
 * Brand's "Customer account" (layout-library plan U9, KTD-8): the account's
 * layout and its sign-in page's, each pictured with a sample customer in
 * the site's colours and look. Drawn only while the account area is on
 * (`SITE_ACCOUNT_AREA`, served as `options.accountArea`).
 *
 * Nothing is stored until the owner picks: "As it is now" and "Form only"
 * (today's sign-in) are no `account` at all.
 */
export function AccountLookPicker({
    style,
    onChange,
    variables,
}: {
    style: SiteStyle;
    onChange: (next: SiteStyle) => void;
    variables?: Record<string, string>;
}) {
    const account: SiteAccountStyle = style.account ?? {};
    const look = style.look;
    const set = (next: SiteAccountStyle) => onChange(withAccount(style, next));
    // A sign-in layout alone draws the `menu` shell (the site's renderer).
    const shell = account.layout ?? "menu";

    const layouts: BrandChoice<AccountLayout>[] = [
        {
            id: null,
            // Today's account isn't one of the layouts: nothing to picture.
            label: "As it is now",
        },
        ...ACCOUNT_LAYOUTS.map((id) => ({
            id,
            label: ACCOUNT_LAYOUT_NAMES[id],
            recommended: id === "overview",
            picture: (
                <AccountFixturePreview layout={id} look={lookFrame(look)} />
            ),
        })),
    ];
    const signIns: BrandChoice<SignInLayout>[] = [
        {
            id: null,
            label: SIGN_IN_NAMES.plain,
            picture: (
                <AccountFixturePreview
                    layout={shell}
                    signIn="plain"
                    look={lookFrame(look)}
                />
            ),
        },
        {
            id: "beside",
            label: SIGN_IN_NAMES.beside,
            picture: (
                <AccountFixturePreview
                    layout={shell}
                    signIn="beside"
                    look={lookFrame(look)}
                />
            ),
        },
    ];

    return (
        <div className="space-y-4" data-account-look-picker="">
            <BrandChoiceCards
                heading="Account layout"
                name="account"
                value={account.layout ?? null}
                choices={layouts}
                variables={variables}
                look={look}
                height={120}
                onPick={(layout) =>
                    set({ ...account, layout: layout ?? undefined })
                }
            />
            <BrandChoiceCards
                heading="Sign-in page"
                name="sign-in"
                value={account.signIn === "beside" ? "beside" : null}
                choices={signIns}
                variables={variables}
                look={look}
                height={120}
                onPick={(signIn) =>
                    set({ ...account, signIn: signIn ?? undefined })
                }
            />
        </div>
    );
}

/** The Brand panel's row: opens `AccountLookPicker`. */
export function AccountLookRow(props: {
    style: SiteStyle;
    onChange: (next: SiteStyle) => void;
    variables?: Record<string, string>;
}) {
    return (
        <BrandRow
            title="Customer account"
            name="account"
            line={accountLine(props.style)}
        >
            <AccountLookPicker {...props} />
        </BrandRow>
    );
}
