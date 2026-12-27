import type {
    ChromeFooter,
    ChromeHeader,
    LookId,
    SiteChrome,
    SiteLookId,
} from "@saroh/block-contract";
import { CHROME_FOOTERS, CHROME_HEADERS } from "@saroh/block-contract";
import { act, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { chromeOf, footerLookOf, headerLookOf } from "./look-chrome";
import { SiteFooter, SiteHeader } from "./site-chrome";
import type { SiteContact } from "./site-footer-contact";
import type { SiteHeaderAction } from "./site-header-menu";
import { StickyActions } from "./sticky-actions";
import { viewport } from "./test-viewport";

/**
 * Header and footer layouts (layout-library plan U7, KTD-6): the owner's
 * choice in `SiteStyle.chrome`, for Classic and every look. Absent draws
 * exactly today's chrome. jsdom lays nothing out, so what CSS decides
 * (over the photo, phone only) is checked by the classes that decide it.
 */

const LOOKS: (LookId | undefined)[] = [undefined, "folio", "quiet", "live"];
const MENU = [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/shop", kind: "SHOP" },
    { label: "About", href: "/about" },
    { label: "Book a workshop", href: "/book", kind: "BOOK" },
];
const BOOK: SiteHeaderAction = { kind: "book", label: "Book", href: "/book" };
const CONTACT: SiteContact = {
    phone: "+919845012345",
    email: "hello@example.com",
    address: null,
    places: [
        {
            name: null,
            address: "Lake Road\nPune 411001",
            hours: [
                { day: "MON", open: "00:00", close: "00:00", closed: true },
                { day: "TUE", open: "10:00", close: "20:00", closed: false },
            ],
        },
    ],
    social: [
        { network: "whatsapp", url: "https://wa.me/919845012345" },
        { network: "instagram", url: "https://www.instagram.com/example" },
    ],
    timeZone: "Asia/Kolkata",
};
const SESSION = { signedIn: true, bookings: true, orders: true };
const NOW = new Date("2026-12-08T06:00:00Z");

function header(look: SiteLookId | undefined, chrome?: SiteChrome | null) {
    return render(
        <SiteHeader
            name="Marigold Lane"
            navigation={MENU}
            action={BOOK}
            look={look}
            contact={CONTACT}
            session={SESSION}
            shopServes
            bag={<button aria-label="Your bag, 2 items">2</button>}
            account={<a href="/account">Your account</a>}
            chrome={chrome}
        />,
    );
}

function footer(look: SiteLookId | undefined, chrome?: SiteChrome | null) {
    return render(
        <SiteFooter
            footer={{ format: "markdown", value: "Flowers cut this morning." }}
            name="Marigold Lane"
            look={look}
            action={BOOK}
            contact={CONTACT}
            session={SESSION}
            credit={{ href: "https://saroh.in/?ref=x" }}
            now={NOW}
            chrome={chrome}
        />,
    );
}

/** The element a query found, or the test fails here. */
function el(found: Element | null | undefined): HTMLElement {
    if (!found) throw new Error("not drawn");
    return found as HTMLElement;
}

/** React's ids differ between renders; the markup around them must not. */
const same = (html: string) => html.replace(/_r_\w+_/g, "_id_");

// The hours mark today: a fixed day keeps the snapshots the same every day.
beforeEach(() => {
    // Wednesday 2 Dec 2026, 10:00 in Mumbai.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-02T04:30:00.000Z"));
});

afterEach(() => {
    vi.useRealTimers();
    viewport("desk");
    vi.unstubAllGlobals();
    document.documentElement.removeAttribute("data-site-primary");
    document.documentElement.removeAttribute("data-site-bar");
});

describe("no chrome chosen: today's header and footer, byte for byte", () => {
    it.each(LOOKS)("%s", (look) => {
        const plainHeader = same(header(look).container.innerHTML);
        const plainFooter = same(footer(look).container.innerHTML);
        for (const none of [null, chromeOf({}), chromeOf({ header: "mega" })]) {
            expect(same(header(look, none).container.innerHTML)).toBe(
                plainHeader,
            );
            expect(same(footer(look, none).container.innerHTML)).toBe(
                plainFooter,
            );
        }
        expect(plainHeader).toMatchSnapshot("header");
        expect(plainFooter).toMatchSnapshot("footer");
    });
});

describe.each(LOOKS)("header layouts under %s", (look) => {
    it.each(CHROME_HEADERS)(
        "%s keeps the bag with its count and the account entry",
        (layout: ChromeHeader) => {
            const { container } = header(look, { header: layout });
            const drawn = container.querySelector("[data-site-header]");
            expect(drawn).toHaveAttribute("data-site-header-layout", layout);
            expect(
                within(el(drawn)).getByRole("button", {
                    name: "Your bag, 2 items",
                }),
            ).toHaveTextContent("2");
            // Minimal keeps Sign in in its menu sheet, not the row
            // (FTT-Chrome D).
            if (layout === "minimal") {
                expect(
                    within(el(drawn)).queryByRole("link", {
                        name: "Your account",
                    }),
                ).toBeNull();
            } else {
                expect(
                    within(el(drawn)).getByRole("link", {
                        name: "Your account",
                    }),
                ).toHaveAttribute("href", "/account");
            }
            expect(
                within(el(drawn)).getByRole("link", {
                    name: "Marigold Lane, home",
                }),
            ).toBeInTheDocument();
        },
    );

    it.each(CHROME_HEADERS)(
        "%s on a phone: the name, the bag and the menu; the main action is the bar's",
        (layout: ChromeHeader) => {
            viewport("phone");
            const { container } = header(look, { header: layout });
            const drawn = el(container.querySelector("[data-site-header]"));
            // Never fixed on a phone: the one sticky bar is the Book bar.
            expect(drawn.className.split(/\s+/)).not.toContain("sticky");
            // No second row of pages under it.
            expect(drawn.querySelector("[data-site-phone-row]")).toBeNull();
            // Split, centred and over-photo draw no main button: its page
            // is in the menu (FTT-Chrome A, B). Elsewhere the header's Book
            // gives way on a phone; the bar carries it. A whole class, not
            // a run of two glued together.
            const action = drawn.querySelector("[data-site-header-action]");
            if (layout === "announcement" || layout === "minimal") {
                expect(action?.className.split(/\s+/)).toContain(
                    "max-[699px]:hidden",
                );
            } else {
                expect(action).toBeNull();
            }
            expect(
                within(el(drawn)).getByRole("button", {
                    name: "Menu",
                }),
            ).toBeInTheDocument();
        },
    );
});

describe("the header's special cases", () => {
    it("lays overPhoto over a full-bleed hero only, keyed on the page's mark", () => {
        const { container } = header(undefined, { header: "overPhoto" });
        const drawn = el(container.querySelector("[data-site-header]"));
        // Over anything else it is split: every over-the-photo class waits
        // for the page's first section to be a full-bleed hero.
        expect(drawn.className).toContain(
            "[body:has([data-site-first-hero])_&]:absolute",
        );
        expect(drawn.className.split(/\s+/)).not.toContain("absolute");
        expect(drawn.getAttribute("data-site-look-header")).toBe("folio");
        const split = header(undefined, { header: "split" }).container;
        expect(split.querySelector("[data-site-header] > div")?.className).toBe(
            drawn
                .querySelector(":scope > div")
                ?.className.replace(/ \[body:has.*$/, ""),
        );
    });

    it("draws no strip when the announcement has no words", () => {
        const empty = header(undefined, {
            header: "announcement",
            announcement: { text: "   " },
        });
        expect(
            empty.container.querySelector("[data-site-announcement]"),
        ).toBeNull();
        expect(
            header("quiet", { header: "announcement" }).container.querySelector(
                "[data-site-announcement]",
            ),
        ).toBeNull();
    });

    it("draws the owner's words as plain text, with their link", () => {
        const { container } = header(undefined, {
            header: "announcement",
            announcement: {
                text: "<b>Second flush</b> is in.",
                link: { label: "See the bouquets", href: "/shop" },
            },
        });
        const strip = el(container.querySelector("[data-site-announcement]"));
        expect(strip).toHaveTextContent("<b>Second flush</b> is in.");
        expect(strip.querySelector("b")).toBeNull();
        expect(
            within(el(strip)).getByRole("link", {
                name: "See the bouquets",
            }),
        ).toHaveAttribute("href", "/shop");
        // The strip comes before the header, and is not fixed with it.
        expect(strip.nextElementSibling).toHaveAttribute("data-site-header");
    });

    it("keeps the pages in the menu on a desk under minimal", () => {
        const { container } = header("folio", { header: "minimal" });
        const button = within(
            el(container.querySelector("[data-site-header]")),
        ).getByRole("button", { name: "Menu" });
        expect(button.className).not.toContain("min-[700px]:hidden");
        expect(container.querySelector('nav[aria-label="Site"]')).toBeNull();
    });
});

describe.each(LOOKS)("footer layouts under %s", (look) => {
    it.each(CHROME_FOOTERS)(
        "%s keeps the hours, the ways to reach and the account",
        (layout: ChromeFooter) => {
            const { container } = footer(look, { footer: layout });
            const drawn = el(container.querySelector("[data-site-footer]"));
            const box = within(el(drawn));
            expect(drawn.querySelector("#site-visit")).not.toBeNull();
            expect(
                box.getByRole("link", { name: /directions/i }),
            ).toBeInTheDocument();
            expect(box.getByRole("link", { name: /^Call/ })).toHaveAttribute(
                "href",
                "tel:+919845012345",
            );
            expect(box.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
                "href",
                "https://wa.me/919845012345",
            );
            expect(
                box.getByRole("link", { name: /instagram/i }),
            ).toBeInTheDocument();
            expect(
                box.getByRole("link", { name: "Orders" }),
            ).toBeInTheDocument();
            expect(
                box.getByText("Flowers cut this morning."),
            ).toBeInTheDocument();
            expect(
                box.getByRole("link", { name: "Made with Saroh" }),
            ).toBeInTheDocument();
            if (layout !== "line") {
                expect(drawn.querySelector("[data-site-hours]")).not.toBeNull();
            }
        },
    );

    it("draws address as columns when there is no place to set large", () => {
        const { container } = render(
            <SiteFooter
                footer={null}
                name="Marigold Lane"
                look={look}
                contact={{ ...CONTACT, places: [] }}
                chrome={{ footer: "address" }}
            />,
        );
        expect(
            container
                .querySelector("[data-site-footer-layout]")
                ?.getAttribute("data-site-footer-layout"),
        ).toBe("columns");
        expect(
            container.querySelector("[data-site-look-footer]"),
        ).not.toBeNull();
    });
});

describe("one sticky bar on a phone", () => {
    class Observer {
        observe = () => undefined;
        unobserve = () => undefined;
        disconnect = () => undefined;
    }
    beforeEach(() => {
        viewport("phone");
        vi.stubGlobal("IntersectionObserver", Observer);
        window.history.replaceState(null, "", "/about");
    });

    it.each(CHROME_HEADERS)(
        "a Classic site with %s mounts one bar, and the header is not fixed",
        (layout: ChromeHeader) => {
            const chrome = { header: layout };
            const look = headerLookOf(undefined, chrome) ?? "folio";
            render(
                <>
                    {/* No page action on screen: the bar shows. */}
                    <SiteHeader
                        name="Marigold Lane"
                        navigation={MENU}
                        action={BOOK}
                        chrome={chrome}
                    />
                    <main />
                    <StickyActions look={look} action={BOOK} dock={[]} />
                </>,
            );
            act(() => undefined);
            const fixed = document.querySelectorAll("[data-site-chrome-bar]");
            expect(fixed.length).toBeLessThanOrEqual(1);
            const head = el(document.querySelector("[data-site-header]"));
            expect(head.className.split(/\s+/)).not.toContain("sticky");
            expect(head.className.split(/\s+/)).not.toContain("fixed");
        },
    );
});

describe("which look draws a chosen layout", () => {
    it("is the site's own look, else the layout's, else none", () => {
        expect(headerLookOf("live", { header: "centred" })).toBe("live");
        expect(headerLookOf(undefined, { header: "centred" })).toBe("quiet");
        expect(headerLookOf(undefined, { header: "minimal" })).toBe("folio");
        expect(headerLookOf(undefined, { footer: "band" })).toBeNull();
        expect(headerLookOf(undefined, undefined)).toBeNull();
        expect(footerLookOf(undefined, { footer: "band" })).toBe("folio");
        expect(footerLookOf(undefined, { header: "split" })).toBeNull();
        expect(chromeOf({ header: "nope" })).toBeUndefined();
    });
});

describe("a gym look's header and footer (DEC-317)", () => {
    it("keeps its filled main button under the split layout, the name as its mark", () => {
        const { container } = header("ironworks", { header: "split" });
        const action = container.querySelector("[data-site-header-action]");
        expect(action?.textContent).toBe(BOOK.label);
        expect(action?.className).toContain("!bg-site-accent");
        expect(
            container.querySelector("[data-site-header] [data-site-wordmark]")
                ?.textContent,
        ).toBe("Marigold");
        expect(
            container.querySelector(
                "[data-site-footer] [data-site-wordmark-tag]",
            ),
        ).toBeNull();
        expect(
            footer("ironworks").container.querySelector(
                "[data-site-footer-name] [data-site-wordmark-tag]",
            )?.textContent,
            // The line, then the town of the business's address, as
            // the board's footer says it.
        ).toBe("Lane · Pune");
    });

    it("leaves the frame look's split header as it was", () => {
        const { container } = header("live", { header: "split" });
        expect(container.querySelector("[data-site-header-action]")).toBeNull();
        expect(container.querySelector("[data-site-wordmark]")).toBeNull();
    });
});
