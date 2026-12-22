import type { AccountLayout, LookId } from "@saroh/block-contract";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SiteChromeFrame } from "./account-header";
import { AccountHome } from "./account-home";
import {
    AccountLayoutFrame,
    PHONE_BAR_MAX,
    phoneBarTabs,
} from "./account-layout";
import type { CodeRequestResult, SignInApi, VerifyResult } from "./api";
import type { AccountView, AccountHome as HomeData } from "./model";
import { SignInBeside } from "./sign-in-beside";

/**
 * The account in the layout the owner picked (KTD-8, plan U12). Absent
 * `account` is today's, held by `classic-account-pin.test.tsx` and
 * `looks-account.test.tsx`; these hold each layout, the audit's fixes and
 * the `beside` sign-in.
 */

const nav = vi.hoisted(() => ({
    pathname: "/account",
    replace: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({
        push: nav.push,
        replace: nav.replace,
        refresh: nav.refresh,
    }),
    usePathname: () => nav.pathname,
    useSearchParams: () => new URLSearchParams(),
}));

const LAYOUTS: AccountLayout[] = ["menu", "tabs", "overview"];

/** A business with everything: orders, bookings, a plan, messages. */
const ACCOUNT: AccountView = {
    name: "Asha Kumar",
    email: "asha@example.com",
    phone: null,
    businessName: "Northwind Studio",
    tabs: [
        { key: "home", label: "Home" },
        { key: "bookings", label: "Bookings" },
        { key: "orders", label: "Orders" },
        { key: "plan", label: "Plan" },
        { key: "messages", label: "Messages" },
        { key: "me", label: "Your details" },
    ],
    offers: { appointments: true, orders: true, plans: true },
    bookingsLabel: "Bookings",
    healthNotes: false,
    unreadMessages: 1,
};

const HOME: HomeData = {
    nextBooking: {
        ok: true,
        value: {
            ref: "bk_1",
            service: "Hatha yoga",
            startAt: "2026-10-20T01:30:00.000Z",
            endAt: "2026-10-20T02:30:00.000Z",
            timezone: "Asia/Kolkata",
            staff: "Meera",
            online: false,
        },
    },
    classes: { ok: true, value: null },
    orders: {
        ok: true,
        value: [
            {
                ref: "ord_1",
                number: "1093",
                placedAt: "2026-10-19T13:12:00.000Z",
                total: "560.00",
                currency: "INR",
                open: true,
                status: "Preparing",
                fulfilment: "Pick-up",
                items: [{ name: "Country sourdough", quantity: 1 }],
                moreItems: 0,
            },
        ],
    },
    plan: {
        ok: true,
        value: {
            ref: "sub_1",
            name: "Monthly unlimited",
            price: "2400.00",
            currency: "INR",
            interval: "month",
            status: "ACTIVE",
            renewsAt: "2026-11-01T00:00:00.000Z",
            pausedUntil: null,
            endsAt: null,
        },
    },
};

const API = {
    payInvoice: vi.fn(),
    leaveLine: vi.fn(),
} as unknown as Parameters<typeof AccountHome>[0]["api"];

function frame(
    layout: AccountLayout,
    extra: Partial<Parameters<typeof AccountLayoutFrame>[0]> = {},
) {
    return (
        <AccountLayoutFrame
            layout={layout}
            businessName="Northwind Studio"
            tabs={ACCOUNT.tabs}
            name={ACCOUNT.name}
            email={ACCOUNT.email}
            unreadMessages={1}
            greeting="Good morning"
            signOut={() => Promise.resolve({ ok: true })}
            {...extra}
        >
            <AccountHome
                account={ACCOUNT}
                home={HOME}
                api={API}
                now="2026-10-19T12:00:00.000Z"
                arrangement={layout === "overview" ? "overview" : undefined}
            />
        </AccountLayoutFrame>
    );
}

beforeEach(() => {
    nav.pathname = "/account";
    nav.replace.mockReset();
    nav.refresh.mockReset();
    window.sessionStorage.clear();
});

describe("each account layout", () => {
    for (const layout of LAYOUTS) {
        it(`${layout}: home and nav for a customer with orders, a booking and a plan`, () => {
            const html = renderToStaticMarkup(frame(layout));
            expect(html).toMatchSnapshot();
            render(frame(layout));
            const row = document.querySelector(
                `[data-account-layout-tabs="${layout}"]`,
            );
            expect(row).not.toBeNull();
            // Every tab the API sent, Home marked as the page.
            expect(row?.querySelectorAll("a")).toHaveLength(6);
            expect(
                row?.querySelector("[aria-current=page]")?.textContent,
            ).toContain("Home");
            // The one heading greets her.
            expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
                "Good morning, Asha.",
            );
        });
    }

    it("menu and overview: the side menu names her and has Sign out; tabs has none", () => {
        for (const layout of ["menu", "overview"] as const) {
            const { unmount } = render(frame(layout));
            expect(
                document.querySelector("[data-account-who]")?.textContent,
            ).toBe("Asha Kumarasha@example.com");
            expect(
                screen.getByRole("button", { name: "Sign out" }),
            ).toBeInTheDocument();
            unmount();
        }
        render(frame("tabs"));
        expect(document.querySelector("[data-account-who]")).toBeNull();
        expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    });

    it("overview: Home's cards are equal, one alert at a time; menu keeps today's Home", () => {
        const overview = renderToStaticMarkup(frame("overview"));
        expect(overview).toContain('data-account-home="overview"');
        const today = renderToStaticMarkup(
            <AccountHome
                account={ACCOUNT}
                home={HOME}
                api={API}
                now="2026-10-19T12:00:00.000Z"
            />,
        );
        expect(today).not.toContain("data-account-home");
        expect(renderToStaticMarkup(frame("menu"))).toContain(today);
    });
});

describe("the audit's account fixes", () => {
    it("audit 15: a phone's bar holds five tabs, Your details behind the avatar, labels on one line", () => {
        render(frame("menu"));
        const bar = document.querySelector("[data-account-layout-bar]");
        const labels = Array.from(
            bar?.querySelectorAll<HTMLElement>("[data-tab-label]") ?? [],
        );
        expect(labels.map((l) => l.textContent)).toEqual([
            "Home",
            "Bookings",
            "Orders",
            "Plan",
            "Messages",
        ]);
        for (const label of labels) {
            expect(label.className).toContain("whitespace-nowrap");
            expect(label.className).toContain("truncate");
        }
        expect(bar).toHaveAttribute("data-site-chrome-bar", "account");
        const avatar = document.querySelector("[data-account-avatar]");
        expect(avatar).toHaveAttribute("href", "/account/me");
        expect(avatar).toHaveAttribute("aria-label", "Your details");
    });

    it("audit 15: with no plans sold, Plan is absent, and five tabs keep Details in the bar", () => {
        const tabs = ACCOUNT.tabs.filter((t) => t.key !== "plan");
        render(frame("tabs", { tabs }));
        expect(screen.queryByRole("link", { name: /Plan/ })).toBeNull();
        expect(phoneBarTabs(tabs)).toEqual(tabs);
        expect(tabs.length).toBe(PHONE_BAR_MAX);
        expect(document.querySelector("[data-account-avatar]")).toBeNull();
    });

    it("audit 14: a phone has the way back, by the site's name", () => {
        render(frame("overview"));
        const back = document.querySelector("[data-account-back]");
        expect(back).toHaveAttribute("href", "/");
        expect(back?.textContent).toBe("Northwind Studio");
    });

    it("keeps the site's header and footer around the account, on Classic too", () => {
        nav.pathname = "/account/orders";
        const chrome = (accountLayout: boolean) =>
            renderToStaticMarkup(
                <SiteChromeFrame
                    header={<header>Site header</header>}
                    footer={<footer>Site footer</footer>}
                    account
                    accountLayout={accountLayout}
                >
                    <p>Account</p>
                </SiteChromeFrame>,
            );
        expect(chrome(true)).toContain("Site header");
        expect(chrome(true)).toContain("Site footer");
        // Absent: today's compact account, without them.
        expect(chrome(false)).not.toContain("Site header");
    });

    it("a customer with nothing yet sees a way to reach the business in each layout", () => {
        const empty: HomeData = {
            nextBooking: { ok: true, value: null },
            classes: { ok: true, value: null },
            orders: { ok: true, value: [] },
            plan: { ok: true, value: null },
        };
        for (const layout of LAYOUTS) {
            const { unmount } = render(
                <AccountLayoutFrame
                    layout={layout}
                    businessName="Northwind Studio"
                    tabs={ACCOUNT.tabs}
                    name={null}
                    greeting="Good morning"
                >
                    <AccountHome
                        account={{ ...ACCOUNT, unreadMessages: 0 }}
                        home={empty}
                        api={API}
                        doors={{ bookHref: "/book", shopHref: "/shop" }}
                        arrangement={
                            layout === "overview" ? "overview" : undefined
                        }
                    />
                </AccountLayoutFrame>,
            );
            expect(
                screen.getByRole("link", { name: "Message Northwind Studio" }),
            ).toHaveAttribute("href", "/account/messages");
            expect(
                screen.getByRole("link", { name: "Book a time" }),
            ).toBeInTheDocument();
            unmount();
        }
    });
});

describe("the sign-in layouts", () => {
    const OPTIONS = {
        businessName: "Northwind Studio",
        phone: null,
        challenge: { required: false, siteKey: null },
    };
    const signIn: SignInApi = {
        requestCode: (): Promise<CodeRequestResult> =>
            Promise.resolve({ ok: true, resendAfterSeconds: 30 }),
        verifyCode: (): Promise<VerifyResult> =>
            Promise.resolve({
                ok: true,
                customer: { email: "asha@example.com", name: "Asha Kumar" },
            }),
    };

    function beside(photo: string | null, look?: LookId) {
        return (
            <AccountLayoutFrame
                layout="menu"
                look={look}
                businessName="Northwind Studio"
                tabs={[]}
                greeting=""
                title={false}
            >
                <SignInBeside
                    look={look}
                    businessName="Northwind Studio"
                    photo={photo}
                    options={OPTIONS}
                    api={signIn}
                    lead="Sign in to see your bookings with Northwind Studio."
                />
            </AccountLayoutFrame>
        );
    }

    it("beside: the form beside the site's photograph, one heading, no tabs", () => {
        const html = renderToStaticMarkup(
            beside("https://img.example.com/front.jpg"),
        );
        expect(html).toMatchSnapshot();
        render(beside("https://img.example.com/front.jpg"));
        expect(
            screen
                .getAllByRole("heading", { level: 1 })
                .map((h) => h.textContent),
        ).toEqual(["Sign in to Northwind Studio"]);
        expect(document.querySelector("[data-sign-in-photo]")).toHaveAttribute(
            "alt",
            "",
        );
        expect(document.querySelector("[data-account-layout-bar]")).toBeNull();
    });

    it("beside with no photograph: the form alone, in a look's own heading", () => {
        render(beside(null, "quiet"));
        expect(document.querySelector("[data-sign-in-photo]")).toBeNull();
        expect(
            document.querySelector("[data-sign-in-beside]")?.className ?? "",
        ).toBe("");
        expect(
            document.querySelector("[data-account-sign-in]"),
        ).toHaveAttribute("data-account-sign-in", "quiet");
    });

    it("audit 5: signing in goes back to where it started, through the one return path", async () => {
        window.sessionStorage.setItem(
            "saroh.sign-in-opener",
            JSON.stringify({
                from: "/shop?bag=1",
                title: "Shop",
                to: "/account",
            }),
        );
        render(beside(null));
        expect(
            await screen.findByText(/You'll come back to Shop\./),
        ).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText("Email"), {
            target: { value: "asha@example.com" },
        });
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send me a code" }),
            );
            await Promise.resolve();
        });
        await act(async () => {
            fireEvent.change(screen.getByLabelText("Code"), {
                target: { value: "123456" },
            });
            await Promise.resolve();
        });
        expect(await screen.findByRole("status")).toHaveTextContent(
            "Signed in. Taking you back to Shop…",
        );
        expect(nav.replace).toHaveBeenCalledWith("/shop?bag=1");
    });
});
