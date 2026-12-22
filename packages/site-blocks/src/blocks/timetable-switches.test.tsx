import type { RenderedTimetable } from "@saroh/block-contract";
import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { PublicTimetable, TimetableSession } from "../lib/timetable-read";
import TimetableSection from "./timetable";

/**
 * The Timetable's merchant switches and words (owner, 5 Dec): "Offer the
 * waitlist" (absent: on) and the layouts' own words, each absent meaning
 * today's. Absent draws byte for byte what it drew before.
 */

function at(date: string, time: string, name: string, placesLeft: number) {
    return {
        serviceId: `svc-${name}`,
        serviceName: name,
        durationMinutes: 45,
        startAt: new Date(`${date}T${time}:00+05:30`).toISOString(),
        date,
        time,
        staffName: "Meera",
        placesLeft,
        capacity: 10,
    } satisfies TimetableSession;
}

const WEEK: PublicTimetable = {
    timezone: "Asia/Kolkata",
    days: Array.from({ length: 7 }, (_, i) =>
        new Date(Date.UTC(2026, 11, 7 + i)).toISOString().slice(0, 10),
    ),
    sessions: [
        at("2026-12-07", "07:00", "Spin", 4),
        at("2026-12-07", "18:00", "Boxing", 0),
    ],
};

const NOW = new Date("2026-12-07T06:00:00+05:30");

function draw(content: RenderedTimetable, look?: "folio" | "live") {
    return render(
        <TimetableSection
            content={content}
            timetable={WEEK}
            bookHref="/book"
            look={look}
            now={NOW}
        />,
    );
}

describe.each(["today", "byClass", "list"] as const)(
    "the %s layout",
    (variant) => {
        // `list` is drawn by the look's week; Classic's list offers no waitlist.
        const look = variant === "list" ? "folio" : undefined;

        it("offers the waitlist on a full class by default", () => {
            draw({ variant }, look);
            // A look draws the week twice (desk and phone): the first will do.
            expect(
                screen.getAllByRole("link", {
                    name: /^Join the waitlist: Boxing/,
                })[0],
            ).toHaveAttribute("href", expect.stringContaining("step=when"));
        });

        it("with the waitlist off, a full class says Full and links nowhere", () => {
            const { container } = draw({ variant, showWaitlist: false }, look);
            expect(
                screen.queryByRole("link", { name: /waitlist/i }),
            ).toBeNull();
            expect(container).not.toHaveTextContent(/waitlist/i);
            expect(container).toHaveTextContent("Full");
            // Book on an open class is untouched.
            expect(
                screen.getAllByRole("link", { name: /^Book Spin/ })[0],
            ).toBeInTheDocument();
        });

        it("says the merchant's words, and names each button by them", () => {
            draw(
                {
                    variant,
                    bookLabel: "Reserve",
                    waitlistLabel: "Hold my spot",
                },
                look,
            );
            const book = screen.getAllByRole("link", {
                name: /^Reserve: Spin/,
            })[0];
            expect(book).toHaveTextContent("Reserve");
            const wait = screen.getAllByRole("link", {
                name: /^Hold my spot: Boxing/,
            })[0];
            expect(wait).toHaveTextContent("Hold my spot");
        });

        it("draws the same markup when no word or switch is set", () => {
            const plain = renderToString(
                <TimetableSection
                    content={{ variant }}
                    timetable={WEEK}
                    bookHref="/book"
                    look={look}
                />,
            );
            const blank = renderToString(
                <TimetableSection
                    content={{ variant, bookLabel: "  ", showWaitlist: true }}
                    timetable={WEEK}
                    bookHref="/book"
                    look={look}
                />,
            );
            expect(blank).toBe(plain);
        });
    },
);

describe("the Today layout's own words", () => {
    it("names the week link and the empty line as the merchant wrote them", () => {
        render(
            <TimetableSection
                content={{
                    variant: "today",
                    weekLinkLabel: "Full schedule",
                    emptyText: "That's it for this week.",
                }}
                timetable={WEEK}
                bookHref="/book"
                now={new Date("2026-12-13T22:00:00+05:30")}
            />,
        );
        expect(
            screen.getByRole("link", { name: /Full schedule/ }),
        ).toHaveAttribute("href", "/book");
        expect(screen.getByText("That's it for this week.")).toBeTruthy();
    });
});

describe("the By class layout's details (owner, 10 Dec)", () => {
    it("says each class's length and price, who takes it and places left", () => {
        const { container } = render(
            <TimetableSection
                content={{ variant: "byClass" }}
                timetable={{
                    ...WEEK,
                    sessions: [
                        {
                            ...at("2026-12-07", "07:00", "Spin", 2),
                            durationMinutes: 60,
                            priceCents: 50000,
                            currency: "INR",
                        },
                    ],
                }}
                bookHref="/book"
                now={NOW}
            />,
        );
        const facts = container.querySelector("[data-timetable-class-facts]");
        expect(facts).toHaveTextContent(/^1 hr · ₹500/);
        expect(container).toHaveTextContent("with Meera");
        expect(container).toHaveTextContent("2 left");
    });

    it("says the length alone for a class with no price", () => {
        const { container } = draw({ variant: "byClass" });
        const facts = Array.from(
            container.querySelectorAll("[data-timetable-class-facts]"),
        ).map((el) => el.textContent);
        expect(facts).toEqual(["45 min", "45 min"]);
    });
});

describe("the By class layout's class pack line (D19)", () => {
    const byClass: RenderedTimetable = { variant: "byClass" };

    it("draws nothing without packs on sale", () => {
        draw(byClass);
        expect(screen.queryByText(/class pack/i)).toBeNull();
    });

    it("links to where packs are bought, in the default words", () => {
        render(
            <TimetableSection
                content={byClass}
                timetable={WEEK}
                bookHref="/book"
                packsHref="/prices"
                now={NOW}
            />,
        );
        expect(
            screen.getByText(/Coming often\? A class pack covers these/),
        ).toBeTruthy();
        expect(
            screen.getByRole("link", { name: "See the class pack" }),
        ).toHaveAttribute("href", "/prices");
    });

    it("says the merchant's words when set", () => {
        render(
            <TimetableSection
                content={{
                    ...byClass,
                    packLine: "Here most weeks?",
                    packLinkLabel: "Buy ten classes",
                }}
                timetable={WEEK}
                bookHref="/book"
                packsHref="/prices"
                look="folio"
                now={NOW}
            />,
        );
        expect(screen.getByText(/Here most weeks\?/)).toBeTruthy();
        expect(
            screen.getByRole("link", { name: "Buy ten classes" }),
        ).toHaveAttribute("href", "/prices");
    });
});

describe("a week with no classes (DEC-317)", () => {
    const EMPTY: PublicTimetable = { ...WEEK, sessions: [] };
    const words = "No classes on the timetable this week.";

    it.each([undefined, "folio"] as const)(
        "says the section's empty words, in look %s",
        (look) => {
            render(
                <TimetableSection
                    content={{ variant: "list", emptyText: words }}
                    timetable={EMPTY}
                    bookHref="/book"
                    look={look}
                    now={NOW}
                />,
            );
            expect(screen.getByRole("status")).toHaveTextContent(words);
        },
    );

    it("draws nothing without them, as Home's section does", () => {
        const { container } = render(
            <TimetableSection
                content={{ variant: "list" }}
                timetable={EMPTY}
                bookHref="/book"
                look="folio"
                now={NOW}
            />,
        );
        expect(container).toBeEmptyDOMElement();
    });
});
