import type { ChromeHeader, LookId, SiteChrome } from "@saroh/block-contract";
import { act, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { chromeOf, dockTabs } from "./look-chrome";
import { SiteFooter, SiteHeader } from "./site-chrome";
import type { SiteContact } from "./site-footer-contact";
import type { SiteHeaderAction } from "./site-header-menu";
import { StickyActions } from "./sticky-actions";
import { viewport } from "./test-viewport";

/**
 * The owner's answers of 5 Dec on the header and footer layouts: Live may
 * use the Centred and Minimal headers (its dock, not a Book bar, carries
 * the main action on a phone), and every word the chrome shows is the
 * merchant's to change (`chrome.words`), absent meaning today's.
 */

const MENU = [
    { label: "Home", href: "/" },
    { label: "Classes", href: "/classes" },
    { label: "Book", href: "/book", kind: "BOOK" },
];
const BOOK: SiteHeaderAction = { kind: "book", label: "Book", href: "/book" };
const CONTACT: SiteContact = {
    phone: "+919812345678",
    email: "hello@example.com",
    address: null,
    places: [
        {
            name: null,
            address: "12 Lake Road\nPune 411001",
            hours: [
                { day: "MON", open: "06:00", close: "21:00", closed: false },
            ],
        },
    ],
    social: [{ network: "whatsapp", url: "https://wa.me/919812345678" }],
    timeZone: "Asia/Kolkata",
};

function header(look: LookId | undefined, chrome?: SiteChrome | null) {
    return render(
        <SiteHeader
            name="Cedar Studio"
            navigation={MENU}
            action={BOOK}
            look={look}
            contact={CONTACT}
            chrome={chrome}
        />,
    );
}

function footer(look: LookId | undefined, chrome?: SiteChrome | null) {
    return render(
        <SiteFooter
            footer={null}
            name="Cedar Studio"
            look={look}
            action={BOOK}
            contact={CONTACT}
            now={new Date("2026-12-07T06:00:00Z")}
            chrome={chrome}
        />,
    );
}

function el(found: Element | null | undefined): HTMLElement {
    if (!found) throw new Error("not drawn");
    return found as HTMLElement;
}

const same = (html: string) => html.replace(/_r_\w+_/g, "_id_");

afterEach(() => {
    viewport("desk");
    vi.unstubAllGlobals();
    document.documentElement.removeAttribute("data-site-bar");
    document.documentElement.removeAttribute("data-site-primary");
});

describe.each(["centred", "minimal"] as ChromeHeader[])(
    "Live with the %s header",
    (layout) => {
        it("puts the menu before the name, as the layout draws it", () => {
            // Centred keeps its menu button for a phone; Minimal at every width.
            viewport("phone");
            const { container } = header("live", { header: layout });
            const drawn = el(container.querySelector("[data-site-header]"));
            expect(drawn).toHaveAttribute("data-site-look-header", "live");
            expect(drawn).toHaveAttribute("data-site-header-layout", layout);
            const row = el(drawn.querySelector(":scope > div"));
            const menu = within(row).getByRole("button", { name: "Menu" });
            const name = within(row).getByRole("link", {
                name: "Cedar Studio, home",
            });
            expect(
                menu.compareDocumentPosition(name) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
        });

        it("on a phone, leaves Book to the dock: one bar, no Book in the header", () => {
            viewport("phone");
            class Observer {
                observe = () => undefined;
                unobserve = () => undefined;
                disconnect = () => undefined;
            }
            vi.stubGlobal("IntersectionObserver", Observer);
            window.history.replaceState(null, "", "/classes");
            const { container } = render(
                <>
                    <SiteHeader
                        name="Cedar Studio"
                        navigation={MENU}
                        action={BOOK}
                        look="live"
                        chrome={{ header: layout }}
                    />
                    <main />
                    <StickyActions
                        look="live"
                        action={BOOK}
                        dock={dockTabs({
                            home: "/",
                            pages: [{ label: "Classes", href: "/classes" }],
                            action: BOOK,
                        })}
                    />
                </>,
            );
            act(() => undefined);
            const head = el(container.querySelector("[data-site-header]"));
            // No Book button in the header on a phone (centred puts its
            // page in the menu; minimal's gives way below 700px).
            const book = head.querySelector("[data-site-header-action]");
            if (book) {
                expect(book.className.split(/\s+/)).toContain(
                    "max-[699px]:hidden",
                );
            }
            expect(
                document.querySelector('[data-site-chrome-bar="book"]'),
            ).toBeNull();
            expect(document.documentElement).toHaveAttribute(
                "data-site-bar",
                "dock",
            );
        });
    },
);

it("sets the centred header's menu from the start of its column", () => {
    const { container } = header("live", { header: "centred" });
    const nav = el(container.querySelector('nav[aria-label="Site"]'));
    expect(nav.parentElement?.className).toContain("min-[700px]:justify-start");
});

describe("the chrome's words", () => {
    const WORDS = {
        action: "Reserve",
        visitUs: "Find the studio",
        hours: "Open",
        visit: "Where",
        talk: "Reach us",
        directions: "Map",
        call: "Ring",
        whatsapp: "Chat",
    };

    it("are today's when none is set, byte for byte", () => {
        for (const look of [undefined, "folio", "quiet", "live"] as const) {
            for (const chrome of [
                { footer: "address" as const },
                { header: "split" as const },
            ]) {
                const withNone = chromeOf({ ...chrome, words: { hours: " " } });
                expect(withNone).toEqual(chrome);
                expect(same(header(look, withNone).container.innerHTML)).toBe(
                    same(header(look, chrome).container.innerHTML),
                );
                expect(same(footer(look, withNone).container.innerHTML)).toBe(
                    same(footer(look, chrome).container.innerHTML),
                );
            }
        }
    });

    it("name the header's main button and its Visit us entry", () => {
        // Announcement keeps the main button (split puts its page in the
        // menu instead, FTT-Chrome A).
        const { container } = header("folio", {
            header: "announcement",
            words: WORDS,
        });
        const head = within(el(container.querySelector("[data-site-header]")));
        expect(head.getByRole("link", { name: "Reserve" })).toHaveAttribute(
            "href",
            "/book",
        );
        expect(
            head.getByRole("link", { name: "Find the studio" }),
        ).toHaveAttribute("href", "#site-visit");
        expect(head.queryByRole("link", { name: "Visit us" })).toBeNull();
    });

    it("name the columns footer's headings and links", () => {
        const { container } = footer("folio", { words: WORDS });
        const foot = within(el(container.querySelector("[data-site-footer]")));
        for (const heading of ["Open", "Where", "Reach us"]) {
            expect(
                foot.getByRole("heading", { name: heading }),
            ).toBeInTheDocument();
        }
        expect(foot.getByRole("link", { name: "Map" })).toBeInTheDocument();
        expect(
            foot.getByRole("link", { name: /^Ring \+91/ }),
        ).toBeInTheDocument();
        expect(foot.getByRole("link", { name: "Chat" })).toBeInTheDocument();
        expect(foot.getByRole("link", { name: "Reserve" })).toBeInTheDocument();
        expect(foot.queryByText("Talk")).toBeNull();
    });

    it("name the address footer's heading, hours and ways there", () => {
        const { container } = footer("quiet", {
            footer: "address",
            words: WORDS,
        });
        const foot = within(el(container.querySelector("[data-site-footer]")));
        expect(foot.getByText("Find the studio")).toBeInTheDocument();
        expect(foot.getByRole("link", { name: "Map" })).toBeInTheDocument();
        // The name holds the words shown, then the number.
        expect(
            foot.getByRole("link", { name: /^Ring: \+91/ }),
        ).toHaveTextContent("Ring");
        // The week is one line and WhatsApp an icon (FTT-Chrome I).
        expect(foot.queryByRole("link", { name: "Chat" })).toBeNull();
        expect(foot.queryByText("Visit us")).toBeNull();
    });

    it("name the band footer's pages column", () => {
        const { container } = render(
            <SiteFooter
                footer={null}
                name="Cedar Studio"
                look="folio"
                contact={CONTACT}
                navigation={[{ label: "Classes", href: "/classes" }]}
                chrome={{ footer: "band", words: { pages: "Shop and book" } }}
            />,
        );
        const foot = within(el(container.querySelector("[data-site-footer]")));
        expect(
            foot.getByRole("heading", { name: "Shop and book" }),
        ).toBeInTheDocument();
        expect(foot.getByRole("link", { name: "Classes" })).toHaveAttribute(
            "href",
            "/classes",
        );
    });
});

beforeEach(() => {
    window.history.replaceState(null, "", "/");
});
