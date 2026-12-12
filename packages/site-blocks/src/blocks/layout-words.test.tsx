import type {
    RenderedBooking,
    RenderedCtaSection,
    RenderedEnquiry,
    RenderedFaq,
    RenderedGallery,
    RenderedHero,
    RenderedPlans,
    RenderedProductGrid,
    RenderedProjects,
    RenderedTestimonials,
} from "@saroh/block-contract";
import { BLOCK_META } from "@saroh/block-contract";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ProjectsSection from "./projects";

import { SAMPLE_PRODUCTS } from "../block-fixture-preview";
import type { PublicPlan } from "../lib/plans-read";
import type { ShopListingCard } from "../product/shop-listing";
import type { BookingLayoutProps } from "./booking-layout";
import { BookingMonthStrip } from "./booking-month-strip";
import { BookingOneLine } from "./booking-one-line";
import { BookingPhoto } from "./booking-photo";
import { BookingPicker } from "./booking-picker";
import CtaSection from "./cta";
import EnquirySection from "./enquiry";
import { EnquirySplit } from "./enquiry-split";
import { FaqBand } from "./faq-band";
import { FaqSplit } from "./faq-split";
import { GalleryFeature } from "./gallery-feature";
import { ShelfPanel } from "./hero-shelf";
import { JournalLead } from "./journal-lead";
import { JournalLeadTwo } from "./journal-lead-two";
import { LookLead } from "./journal-look";
import { PlansClub } from "./plans-club";
import ProductGridSection from "./product-grid";
import { ProjectCaseRows } from "./projects-case-rows";
import { TestimonialsReviews } from "./testimonials-reviews";
import { VisitUsHeadline } from "./visit-us-headline";

/*
 * Owner, 5 Dec: every word a merchant's site shows is the merchant's to
 * change. Each 5 Dec layout's own words: absent, the layout's default;
 * set, the merchant's word in its place.
 */

const reach = {
    phone: "+441134960000",
    whatsapp: "https://wa.me/441134960000",
    email: "hello@example.com",
};
const text = (el: { container: HTMLElement }) => el.container.textContent;

describe("questions' ways to ask", () => {
    const faq = (over: Partial<RenderedFaq> = {}): RenderedFaq => ({
        items: [{ question: "Do you ship?", answer: "Yes." }],
        showAsk: true,
        ...over,
    });

    it("split: the defaults, then the merchant's words", () => {
        const before = text(
            render(<FaqSplit content={faq()} reach={reach} askHref="/ask" />),
        );
        expect(before).toContain("Not here? Ask us.");
        expect(before).toContain("CallWhatsAppMessage");
        const after = render(
            <FaqSplit
                content={faq({
                    askLine: "Still stuck?",
                    callLabel: "Ring us",
                    whatsappLabel: "Chat",
                    messageLabel: "Write",
                })}
                reach={reach}
                askHref="/ask"
            />,
        );
        expect(text(after)).toContain("Still stuck?");
        expect(text(after)).toContain("Ring usChatWrite");
        expect(text(after)).not.toContain("Not here");
        expect(
            after.container.querySelector('a[href^="tel:"]')?.ariaLabel,
        ).toMatch(/^Ring us /);
    });

    it("band: Ask on WhatsApp, or the merchant's word", () => {
        expect(
            text(render(<FaqBand content={faq()} reach={reach} />)),
        ).toContain("Ask on WhatsApp");
        expect(
            text(
                render(
                    <FaqBand
                        content={faq({ whatsappLabel: "Message us" })}
                        reach={reach}
                    />,
                ),
            ),
        ).toContain("Message us");
    });

    it("band: Ask on WhatsApp is filled in the band's text colour, with the mark", () => {
        const { container } = render(<FaqBand content={faq()} reach={reach} />);
        const ask = container.querySelector('a[href^="https://wa.me"]');
        expect(ask?.className).toContain("bg-site-cta-fg");
        expect(ask?.className).toContain("text-site-cta-bg");
        expect(ask?.querySelector("svg")).not.toBeNull();
    });

    it("questions: a closed row shows a plus, an open one a minus", () => {
        const { container } = render(<FaqBand content={faq()} reach={reach} />);
        // The upright stroke is hidden once open, leaving the minus.
        const upright = container.querySelectorAll(
            "summary path.group-open\\:hidden",
        );
        expect(upright.length).toBe(
            container.querySelectorAll("summary").length,
        );
        expect(container.textContent).not.toContain("×");
    });
});

describe("booking layouts' words", () => {
    const ready: BookingLayoutProps["state"] = {
        kind: "ready",
        zone: "UTC",
        fromToday: false,
        days: [
            {
                date: "2026-12-05",
                closed: false,
                starts: [
                    {
                        startAt: "2026-12-05T10:00:00Z",
                        endAt: "2026-12-05T10:45:00Z",
                    },
                ],
            },
        ],
    };
    const props = (
        words?: Partial<RenderedBooking>,
        state = ready,
    ): BookingLayoutProps => ({
        title: "Book",
        description: null,
        beforeYouBook: null,
        state,
        onRetry: () => undefined,
        bookUrl: "/book",
        dayHref: () => "/book?day",
        timeHref: () => "/book?at=1",
        reach,
        askHref: "/ask",
        words: words,
    });
    const mine = {
        nextOpenLabel: "Soonest",
        bookLabel: "Take",
        allTimesLabel: "More times",
        pickDayLabel: "Choose a day",
        pickTimeLabel: "Choose a time on",
        nextLabel: "Go on",
    };

    it("photo", () => {
        const before = text(
            render(
                <BookingPhoto
                    {...props()}
                    image={undefined}
                    imageBrief={null}
                />,
            ),
        );
        expect(before).toMatch(/Next open Sat 5 Dec at/);
        expect(before).toMatch(/Book Sat 5 Dec at/);
        expect(before).toContain("Other times");
        const after = text(
            render(
                <BookingPhoto
                    {...props(mine)}
                    image={undefined}
                    imageBrief={null}
                />,
            ),
        );
        expect(after).toMatch(/Soonest Sat 5 Dec at/);
        expect(after).toMatch(/Take Sat 5 Dec at/);
        expect(after).toContain("More times");
    });

    it("one line", () => {
        const before = text(render(<BookingOneLine {...props()} />));
        expect(before).toMatch(/Next open: Sat 5 Dec at/);
        expect(before).toContain("See every time");
        const after = render(<BookingOneLine {...props(mine)} />);
        expect(text(after)).toMatch(/Soonest: Sat 5 Dec at/);
        expect(text(after)).toContain("More times");
        expect(text(after)).toMatch(/Take \d/);
    });

    it("picker", () => {
        const before = text(render(<BookingPicker {...props()} />));
        expect(before).toContain("Pick a day");
        expect(before).toContain("Pick a time on Saturday 5 Dec");
        expect(before).toContain("Next: your details");
        const after = text(render(<BookingPicker {...props(mine)} />));
        expect(after).toContain("Choose a day");
        expect(after).toContain("Choose a time on Saturday 5 Dec");
        expect(after).toContain("Go on");
    });

    it("month strip", () => {
        const before = render(<BookingMonthStrip {...props()} />);
        expect(text(before)).toContain("See every time");
        expect(before.getByRole("list", { name: "Pick a day" })).toBeTruthy();
        const after = render(<BookingMonthStrip {...props(mine)} />);
        expect(text(after)).toContain("More times");
        expect(after.getByRole("list", { name: "Choose a day" })).toBeTruthy();
    });

    it("the ways to ask when nothing is open", () => {
        const none = { ...ready, days: [] };
        expect(text(render(<BookingOneLine {...props({}, none)} />))).toContain(
            "CallWhatsAppMessage",
        );
        expect(
            text(
                render(
                    <BookingOneLine
                        {...props(
                            { callLabel: "Phone", messageLabel: "Ask" },
                            none,
                        )}
                    />,
                ),
            ),
        ).toContain("PhoneWhatsAppAsk");
    });
});

describe("the closing band's heading and line", () => {
    const band = (over: Partial<RenderedCtaSection> = {}) =>
        ({
            label: "Book now",
            href: "/book",
            variant: "split",
            ...over,
        }) as RenderedCtaSection;

    it("composes words when none are set, and draws the merchant's", () => {
        const before = text(
            render(<CtaSection content={band()} siteName="P" />),
        );
        expect(before).toContain("Book a time with P");
        const after = text(
            render(
                <CtaSection
                    content={band({ heading: "Come in", text: "Any day." })}
                    siteName="P"
                />,
            ),
        );
        expect(after).toContain("Come in");
        expect(after).toContain("Any day.");
        expect(after).not.toContain("Book a time with P");
    });
});

describe("enquiry split's ways to reach", () => {
    const content = (over: Partial<RenderedEnquiry> = {}): RenderedEnquiry => ({
        variant: "split",
        fields: [{ name: "email", label: "Email", type: "email" }],
        ...over,
    });
    it("Call and WhatsApp, or the merchant's words", () => {
        const before = text(
            render(
                <EnquirySplit content={content()} reach={reach}>
                    form
                </EnquirySplit>,
            ),
        );
        expect(before).toContain("Call us");
        expect(before).toContain("WhatsApp");
        const after = text(
            render(
                <EnquirySplit
                    content={content({
                        callLabel: "Ring",
                        whatsappLabel: "Chat",
                    })}
                    reach={reach}
                >
                    form
                </EnquirySplit>,
            ),
        );
        expect(after).toContain("Ring");
        expect(after).toContain("Chat");
        expect(after).not.toContain("WhatsApp");
    });

    it("each way has its mark, the number for a screen reader, and the merchant's notes", () => {
        const { container } = render(
            <EnquirySplit
                content={content({
                    callNote: "Tue to Sun, 10 am to 8 pm",
                    whatsappNote: "Usually within an hour",
                })}
                reach={reach}
            >
                form
            </EnquirySplit>,
        );
        const rows = Array.from(container.querySelectorAll("li a"));
        expect(rows.every((a) => a.querySelector("svg"))).toBe(true);
        expect(rows[0]?.getAttribute("aria-label")).toMatch(/^Call us \+44/);
        expect(rows[0]?.textContent).toContain("Tue to Sun, 10 am to 8 pm");
        expect(rows[1]?.textContent).toContain("Usually within an hour");
    });
});

describe("visit us headline's buttons", () => {
    const draw = (directionsLabel?: string, callLabel?: string) =>
        text(
            render(
                <VisitUsHeadline
                    title="Visit"
                    address="1 High St"
                    extraLine={null}
                    week={null}
                    timeZone="UTC"
                    closedDates={[]}
                    phone="+441134960000"
                    directions="https://maps.example.com"
                    directionsLabel={directionsLabel}
                    callLabel={callLabel}
                />,
            ),
        );
    it("Directions and Call, or the merchant's words", () => {
        expect(draw()).toMatch(/DirectionsCall \+44/);
        expect(draw("Find us", "Ring")).toMatch(/Find usRing \+44/);
    });

    it("marks each button, adds WhatsApp when there is one, and joins the hours with commas", () => {
        const { container } = render(
            <VisitUsHeadline
                title="Visit"
                address="1 High St"
                extraLine={null}
                week={[
                    {
                        day: "MON",
                        open: "10:00",
                        close: "18:00",
                        closed: false,
                    },
                    {
                        day: "SAT",
                        open: "10:00",
                        close: "14:00",
                        closed: false,
                    },
                ]}
                timeZone="UTC"
                closedDates={[]}
                phone="+441134960000"
                directions="https://maps.example.com"
                whatsapp="https://wa.me/441134960000"
                whatsappLabel="Message us"
            />,
        );
        const buttons = Array.from(container.querySelectorAll("a"));
        expect(buttons.map((a) => a.textContent)).toEqual([
            "Directions",
            "Call +44 113 496 0000",
            "Message us",
        ]);
        expect(buttons.every((a) => a.querySelector("svg"))).toBe(true);
        const hours = container.querySelector("[data-visit-hours]");
        expect(hours?.textContent).toContain(", ");
        expect(hours?.textContent).not.toContain("·");
    });
});

describe("journal lead and two's link", () => {
    const posts = [
        {
            key: "a",
            href: "/journal/a",
            title: "A",
            date: "2 Apr 2026",
            dateTime: "2026-04-02",
            excerpt: null,
            image: null,
            minutes: null,
        },
    ];
    it("All posts, or the merchant's words", () => {
        expect(
            text(
                render(
                    <JournalLeadTwo title="J" posts={posts} indexHref="/j" />,
                ),
            ),
        ).toContain("All posts");
        const after = text(
            render(
                <JournalLeadTwo
                    title="J"
                    posts={posts}
                    indexHref="/j"
                    indexLabel="Every story"
                />,
            ),
        );
        expect(after).toContain("Every story");
        expect(after).not.toContain("All posts");
    });

    it("the lead's Continue reading, or the merchant's words (Classic and a look)", () => {
        const post = {
            href: "/j/one",
            title: "One",
            image: null,
            date: null,
            dateTime: null,
            dek: null,
            minutes: null,
            paragraphs: [],
        };
        expect(text(render(<JournalLead post={post} titled />))).toContain(
            "Continue reading",
        );
        for (const drawn of [
            <JournalLead key="c" post={post} titled continueLabel="Read on" />,
            <LookLead
                key="q"
                look="quiet"
                post={post}
                titled
                continueLabel="Read on"
            />,
        ]) {
            const said = text(render(drawn));
            expect(said).toContain("Read on");
            expect(said).not.toContain("Continue reading");
        }
    });
});

describe("reviews' line under the average", () => {
    const content = (
        over: Partial<RenderedTestimonials> = {},
    ): RenderedTestimonials => ({
        items: [{ quote: "Good.", name: "Sam", rating: 5 }],
        reviewSummary: { average: 4.8, count: 12 },
        ...over,
    });
    // Fixed words: the line states the platform's rule (owner, 5 Dec).
    it("always states the rule", () => {
        expect(
            text(render(<TestimonialsReviews content={content()} />)),
        ).toContain("Only customers who bought can review.");
    });

    // Owner, 10 Dec: the rest of the reviews' words are the merchant's.
    it("bought, Reply: and the star bars: the defaults, then the merchant's", () => {
        const reviewed = content({
            items: [
                {
                    quote: "Good.",
                    name: "Sam",
                    rating: 5,
                    productName: "Country loaf",
                    reply: "Thank you!",
                },
            ],
            reviewSummary: {
                average: 4.8,
                count: 12,
                byStar: [1, 0, 0, 1, 10],
            },
        });
        const before = text(render(<TestimonialsReviews content={reviewed} />));
        expect(before).toContain("Sam bought");
        expect(before).toContain("Reply: Thank you!");
        expect(before).toContain("5 stars");
        expect(before).toContain("1 star");
        const after = text(
            render(
                <TestimonialsReviews
                    content={{
                        ...reviewed,
                        boughtLabel: "picked up",
                        replyLabel: "Our answer:",
                        starsLabel: "{n} of 5",
                    }}
                />,
            ),
        );
        expect(after).toContain("Sam picked up");
        expect(after).toContain("Our answer: Thank you!");
        expect(after).toContain("5 of 5");
        expect(after).toContain("1 of 5");
        expect(after).not.toContain("stars");
    });
});

describe("enquiry's mark on a required box", () => {
    const draw = (neededLabel?: string) =>
        render(
            <EnquirySection
                content={{
                    variant: "split",
                    formId: "form_1",
                    neededLabel,
                    fields: [
                        {
                            name: "email",
                            label: "Email",
                            type: "email",
                            required: true,
                        },
                        {
                            name: "topic",
                            label: "Topic",
                            type: "choice",
                            required: true,
                            options: ["Yes", "No"],
                        },
                    ],
                }}
            />,
        ).container.querySelector("form")?.textContent;

    it("(needed), or the merchant's word", () => {
        expect(draw()).toContain("Email (needed)");
        const after = draw("(required)");
        expect(after).toContain("Email (required)");
        expect(after).toContain("Topic (required)");
        expect(after).not.toContain("(needed)");
    });
});

describe("plans club's line under the featured plan", () => {
    const plan: PublicPlan = {
        id: "p1",
        name: "Monthly",
        description: null,
        price: "1200.00",
        currency: "INR",
        interval: "MONTH",
        mostChosen: false,
    };
    const draw = (content: RenderedPlans) =>
        render(
            <PlansClub
                content={content}
                title="Plans"
                intro={null}
                plans={[plan]}
                highlight={false}
                showDescriptions={false}
                eyebrow={() => null}
                badge={null}
                price={() => null}
                action={() => <span>Join</span>}
            />,
        );
    it("draws nothing until set, then the merchant's line", () => {
        expect(
            draw({}).container.querySelector("[data-plans-lead-note]"),
        ).toBeNull();
        expect(
            draw({
                leadNote: "Pause or stop any month",
            }).container.querySelector("[data-plans-lead-note]")?.textContent,
        ).toBe("Pause or stop any month");
    });
});

describe("projects case rows' labels and link", () => {
    const items: RenderedProjects["items"] = [
        {
            title: "Hotel menu",
            role: "Design",
            client: "A hotel",
            size: "40 rooms",
            link: "/work/hotel",
        },
    ];
    it("the defaults, or the merchant's words", () => {
        const before = text(
            render(<ProjectCaseRows items={items} linkWords="View project" />),
        );
        expect(before).toContain("What we didDesignForA hotel, 40 rooms");
        const after = text(
            render(
                <ProjectCaseRows
                    items={items}
                    linkWords="Read the case"
                    labels={{
                        roleLabel: "Our part",
                        clientLabel: "Client",
                        sizeLabel: "Scale",
                    }}
                />,
            ),
        );
        expect(after).toContain("Our partDesignClientA hotel, 40 rooms");
        // With no client, the size keeps its own row and words.
        const sizeOnly = text(
            render(
                <ProjectCaseRows
                    items={[{ title: "Hotel menu", size: "40 rooms" }]}
                    linkWords="Read the case"
                    labels={{ sizeLabel: "Scale" }}
                />,
            ),
        );
        expect(sizeOnly).toContain("Scale40 rooms");
        expect(after).toContain("Read the case");
    });
});

describe("projects' link words on every layout", () => {
    it.each(["cards", "list", "rows", "caseRows"] as const)(
        "%s: the default, or the merchant's words",
        (variant) => {
            const project = { title: "Hotel menu", link: "/work/hotel" };
            const before = text(
                render(
                    <ProjectsSection
                        content={{ variant, title: "Work", items: [project] }}
                    />,
                ),
            );
            // Rows show "View project"; the rest "Read about it" (FTT-Projects).
            const word = variant === "rows" ? "View project" : "Read about it";
            expect(before).toContain(word);
            const after = text(
                render(
                    <ProjectsSection
                        content={{
                            variant,
                            title: "Work",
                            items: [project],
                            linkLabel: "Read the case",
                        }}
                    />,
                ),
            );
            expect(after).toContain("Read the case");
            expect(after).not.toContain(word);
        },
    );
});

describe("gallery feature's heading and line", () => {
    const content = (over: Partial<RenderedGallery> = {}): RenderedGallery => ({
        variant: "feature",
        images: [{ src: "/a.jpg", alt: "" }],
        ...over,
    });
    it("draws none until set, then the merchant's", () => {
        expect(
            render(
                <GalleryFeature content={content()} />,
            ).container.querySelector("h2"),
        ).toBeNull();
        const after = render(
            <GalleryFeature
                content={content({
                    title: "The room",
                    intro: "Light all day.",
                })}
            />,
        );
        expect(after.container.querySelector("h2")?.textContent).toBe(
            "The room",
        );
        expect(text(after)).toContain("Light all day.");
    });
});

describe("the hero shelf's words", () => {
    const card = {
        slug: "loaf",
        name: "Loaf",
        currency: "INR",
        price: "100.00",
        mrp: null,
        priceFrom: false,
        image: null,
        blurb: null,
        soldOut: false,
    } as unknown as ShopListingCard;
    const hero = (panel: Partial<NonNullable<RenderedHero["panel"]>>) =>
        ({ heading: "Hi", panel: { kind: "shelf", ...panel } }) as RenderedHero;
    const draw = (content: RenderedHero, products: ShopListingCard[]) =>
        text(
            render(
                <ShelfPanel
                    content={content}
                    load={{ kind: "ready", products }}
                    canvas={false}
                />,
            ),
        );
    it("the defaults, or the merchant's words", () => {
        expect(draw(hero({}), [card])).toMatch(/View Loaf/);
        expect(draw(hero({}), [])).toContain(
            "Everything we sell is in the shop.See the shop",
        );
        const mine = hero({
            viewLabel: "Open",
            shopLabel: "Whole shop",
            shopLine: "All of it is here.",
        });
        expect(draw(mine, [card])).toMatch(/Open Loaf/);
        expect(draw(mine, [])).toContain("All of it is here.Whole shop");
    });
});

describe("product list's button on every row", () => {
    const list = BLOCK_META.productGrid.fixtures.list as RenderedProductGrid;
    const draw = (over: Partial<RenderedProductGrid> = {}) =>
        render(
            <ProductGridSection
                content={{ ...list, ...over }}
                feed={{ products: SAMPLE_PRODUCTS, basePath: "/shop" }}
            />,
        ).container;
    const buttons = (root: HTMLElement) =>
        Array.from(
            root.querySelectorAll<HTMLElement>("[data-product-list] > li"),
        ).map((row) => row.querySelector("a[aria-label]")?.textContent ?? null);

    it("off: only the rows that had one before", () => {
        const before = draw();
        expect(draw({ rowButton: undefined }).innerHTML).toBe(before.innerHTML);
        expect(buttons(before)).toContain(null);
    });

    it("on: every row, in the merchant's words and style", () => {
        const on = buttons(draw({ rowButton: true }));
        expect(on.every((words) => words !== null)).toBe(true);
        expect(on).toContain("View");
        const mine = draw({
            rowButton: true,
            buttonLabel: "See it",
            buttonStyle: "primary",
        });
        const words = buttons(mine);
        expect(words).toContain("See it");
        expect(words).not.toContain("View");
        const styled = mine.querySelector('a[aria-label^="See it:"]');
        expect(styled?.className).not.toContain("border-site-rule");
    });
});
