import type {
    RenderedPerson,
    RenderedServicesList,
    RenderedTimetable,
} from "@saroh/block-contract";
import { LOOKS } from "@saroh/block-contract";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PersonSection from "./blocks/person";
import type { PublicService } from "./blocks/service-words";
import ServicesListSection from "./blocks/services-list";
import TimetableSection from "./blocks/timetable";
import { EditableText } from "./editable-text";
import type { PublicTimetable, TimetableSession } from "./lib/timetable-read";
import { dressRules } from "./look-dress";

/*
 * The gym looks' second round (DEC-317): the boards' class photo cards,
 * the date-strip timetable, the coaches beside one photo, the alternating
 * grounds and a heading's starred words.
 */

function session(
    date: string,
    time: string,
    name: string,
    placesLeft: number,
    staffName: string | null = "Vikram Sethi",
): TimetableSession {
    return {
        serviceId: `svc-${name}`,
        serviceName: name,
        durationMinutes: 60,
        startAt: new Date(`${date}T${time}:00+05:30`).toISOString(),
        date,
        time,
        staffName,
        placesLeft,
        capacity: 12,
    };
}

const DAYS = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(2026, 11, 21 + i)).toISOString().slice(0, 10),
);

const WEEK: PublicTimetable = {
    timezone: "Asia/Kolkata",
    days: DAYS,
    sessions: [
        session("2026-12-22", "06:30", "Barbell basics", 4),
        session("2026-12-22", "18:00", "Deadlift clinic", 0, "Meera Kapoor"),
        session("2026-12-23", "07:30", "Powerlifting", 6),
    ],
};

const DAYS_CONTENT: RenderedTimetable = {
    variant: "days",
    title: "This week *on the floor*",
};

describe("the date-strip timetable", () => {
    it("opens on the first day with a class, in rows with Book and the waitlist", () => {
        render(
            <TimetableSection
                content={DAYS_CONTENT}
                timetable={WEEK}
                bookHref="/book"
                look="live"
            />,
        );
        const tabs = screen.getAllByRole("tab");
        expect(tabs).toHaveLength(7);
        // Monday has nothing: Tuesday is chosen.
        expect(tabs[1]).toHaveAttribute("aria-selected", "true");
        const panel = screen.getByRole("tabpanel");
        expect(within(panel).getByText("Barbell basics")).toBeInTheDocument();
        expect(
            within(panel).getByRole("link", { name: /^Book Barbell basics/ }),
        ).toHaveAttribute(
            "href",
            "/book?service=svc-Barbell+basics&date=2026-12-22&start=06%3A30&step=details",
        );
        expect(
            within(panel).getByRole("link", {
                name: /^Join the waitlist: Deadlift clinic/,
            }),
        ).toBeInTheDocument();
        expect(within(panel).getByText("Full")).toBeInTheDocument();
    });

    it("moves day with the arrow keys and narrows to one class with a chip", () => {
        render(
            <TimetableSection
                content={DAYS_CONTENT}
                timetable={WEEK}
                bookHref="/book"
                look="live"
            />,
        );
        fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowRight" });
        expect(screen.getAllByRole("tab")[2]).toHaveAttribute(
            "aria-selected",
            "true",
        );
        const panel = screen.getByRole("tabpanel");
        expect(within(panel).getByText("Powerlifting")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Barbell basics" }));
        expect(
            screen.getByRole("button", { name: "Barbell basics" }),
        ).toHaveAttribute("aria-pressed", "true");
        expect(
            screen.getByText("None of that class on this day."),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "All" }));
        expect(
            within(screen.getByRole("tabpanel")).getByText("Powerlifting"),
        ).toBeInTheDocument();
    });
});

const SERVICES: PublicService[] = [
    {
        id: "svc-a",
        name: "Powerlifting",
        description: "Squat, bench, deadlift.",
        durationMinutes: 60,
        priceCents: null,
        currency: null,
    },
    {
        id: "svc-b",
        name: "Open gym",
        description: null,
        durationMinutes: 60,
        priceCents: null,
        currency: null,
    },
];

const CARDS: RenderedServicesList = {
    variant: "photoCards",
    heading: "Four ways to get strong",
    serviceIds: ["svc-a", "svc-b"],
    photos: [
        {
            serviceId: "svc-b",
            image: {
                src: "https://media.example.test/b.jpg",
                alt: "The floor",
            },
        },
    ],
    imageBrief: "Someone mid-lift",
};

describe("the class photo cards", () => {
    it("draws each service's own photo by its id, and Book on it", () => {
        const { container } = render(
            <ServicesListSection
                content={CARDS}
                services={SERVICES}
                bookHref="/book"
                look="live"
            />,
        );
        const cards = container.querySelectorAll(
            "[data-services-photo-cards] > li",
        );
        expect(cards).toHaveLength(2);
        expect(cards[0].querySelector("img")).toBeNull();
        expect(cards[1].querySelector("img")).toHaveAttribute(
            "alt",
            "The floor",
        );
        expect(
            screen.getByRole("link", { name: "Book: Open gym" }),
        ).toHaveAttribute("href", "/book?service=svc-b");
        // The brief is the owner's alone.
        expect(container.querySelector("[data-photo-brief]")).toBeNull();
    });

    it("shows the brief where a photo is missing, in the owner's preview only", () => {
        const { container } = render(
            <ServicesListSection
                content={CARDS}
                services={SERVICES}
                look="live"
                isOwnerPreview
            />,
        );
        expect(container.querySelectorAll("[data-photo-brief]")).toHaveLength(
            1,
        );
        expect(screen.getByText("Someone mid-lift")).toBeInTheDocument();
    });
});

const ROSTER: RenderedPerson = {
    variant: "roster",
    title: "The coaches",
    name: "Vikram Sethi",
    role: "Head coach",
    bio: "Coaches the morning batch.",
    people: [
        { name: "Meera Kapoor", role: "Strength", bio: "Teaches beginners." },
    ],
};

describe("the coaches beside one photo", () => {
    it("shows the first, and the one chosen", () => {
        render(<PersonSection content={ROSTER} look="live" />);
        expect(
            screen.getByRole("button", { name: "Vikram Sethi" }),
        ).toHaveAttribute("aria-pressed", "true");
        expect(
            screen.getByText("Coaches the morning batch."),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Meera Kapoor" }));
        expect(screen.getByText("Teaches beginners.")).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Meera Kapoor" }),
        ).toHaveAttribute("aria-pressed", "true");
        // Every name is a heading, so the list reads as the team.
        expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2);
    });
});

describe("a gym look's grounds and starred words", () => {
    it("alternates sections after the hero only for a look whose board does", () => {
        expect(dressRules(".s", "ironworks")).toMatch(
            /\[data-site-first-hero\] ~ \[data-site-section\]:not\(\[data-site-band\]\):nth-child\(even of \[data-site-section\]:not\(:empty\)\)/,
        );
        expect(dressRules(".s", "flow")).toContain("nth-child(odd of");
        expect(LOOKS.pulse.display?.grounds).toBeUndefined();
        // Pulse's own sheet lays out by position; no ground alternates.
        expect(dressRules(".s", "pulse")).not.toMatch(
            /nth-child\((even|odd) of/,
        );
        // Classic and the three frames are untouched.
        expect(dressRules(".s", "live")).toBe("");
    });

    it("hides the stars and sets the words as the look's board does", () => {
        expect(dressRules(".s", "club")).toMatch(
            /em\[data-site-em\] \{\s*font-style: italic;\s*\}/,
        );
        expect(dressRules(".s", "ring")).toContain("-webkit-text-stroke");
        expect(dressRules(".s", "ring")).toContain("forced-colors: active");
        for (const look of [
            "ironworks",
            "ring",
            "flow",
            "pulse",
            "club",
        ] as const) {
            expect(dressRules(".s", look)).toMatch(
                /\[data-site-em-mark\] \{\s*display: none;/,
            );
        }
    });

    it("draws a heading's starred words as marks, the field's own words in the editor", () => {
        const { container } = render(
            <h2>
                <EditableText field="heading">Four ways *in*.</EditableText>
            </h2>,
        );
        expect(container.querySelector("em[data-site-em]")?.textContent).toBe(
            "*in*",
        );
        // An intro is never read for stars.
        const intro = render(
            <p>
                <EditableText field="intro">Pick *one* or two.</EditableText>
            </p>,
        );
        expect(intro.container.querySelector("em")).toBeNull();
    });
});
