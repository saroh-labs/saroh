// @vitest-environment jsdom
/**
 * The Timetable's switches and words in the inspector (owner, 5 Dec):
 * "Offer the waitlist" (on unless turned off) and the layouts' words,
 * each stored as absent while it is the default, so an untouched section
 * publishes as before.
 *
 * `react-dom/client` + `act` directly, as `services-list.test.tsx` does.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Section, TimetableContent } from "@/lib/sites/service";

import { TimetableFields } from "./timetable";

let root: Root;
let host: HTMLDivElement;

function render(content: TimetableContent & { variant?: string }) {
    const onChange = vi.fn<(next: Section) => void>();
    act(() => {
        root.render(
            <TimetableFields
                section={{
                    key: "sec_week",
                    type: "timetable",
                    contractVersion: 1,
                    content,
                }}
                pages={[]}
                services={{ status: "ready", services: [] }}
                onChange={onChange}
            />,
        );
    });
    return onChange;
}

function last(onChange: ReturnType<typeof render>): TimetableContent {
    const next = onChange.mock.calls.at(-1)?.[0];
    if (next?.type !== "timetable") throw new Error("No change");
    return next.content;
}

function toggle(label: string): HTMLElement {
    const found = Array.from(
        host.querySelectorAll<HTMLElement>('[role="switch"]'),
    ).find(
        (s) =>
            host.querySelector(`label[for="${s.id}"]`)?.textContent === label,
    );
    if (!found) throw new Error(`No "${label}" switch`);
    return found;
}

function field(placeholder: string): TextField {
    const found = Array.from(
        host.querySelectorAll<TextField>("input, textarea"),
    ).find((i) => i.placeholder === placeholder);
    if (!found) throw new Error(`No "${placeholder}" field`);
    return found;
}

/** Long words are a growing text box (DEC-295), short ones an input. */
type TextField = HTMLInputElement | HTMLTextAreaElement;

function type(input: TextField, value: string) {
    const descriptor = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(input) as object,
        "value",
    );
    act(() => {
        descriptor?.set?.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
    });
}

beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
});

describe("the Timetable's waitlist and words (5 Dec)", () => {
    it("offers the waitlist by default, and stores off as false, on as absent", () => {
        const onChange = render({});
        const offer = toggle("Offer the waitlist");
        expect(offer.getAttribute("aria-checked")).toBe("true");
        act(() => offer.click());
        expect(last(onChange).showWaitlist).toBe(false);

        const off = render({ showWaitlist: false });
        // No waitlist, no words for it.
        expect(() => field("Join waitlist")).toThrow();
        act(() => toggle("Offer the waitlist").click());
        expect(last(off).showWaitlist).toBeUndefined();
    });

    it("writes Book's and the waitlist's words, empty keeping today's", () => {
        const onChange = render({});
        type(field("Book"), "Reserve");
        expect(last(onChange).bookLabel).toBe("Reserve");
        type(field("Join waitlist"), "Hold my spot");
        expect(last(onChange).waitlistLabel).toBe("Hold my spot");

        const cleared = render({ bookLabel: "Reserve" });
        type(field("Book"), "");
        expect(last(cleared).bookLabel).toBeUndefined();
    });

    it("offers the Today layout's own words only under Today", () => {
        render({});
        expect(() => field("The whole week")).toThrow();
        const onChange = render({ variant: "today" });
        type(field("The whole week"), "Full schedule");
        expect(last(onChange).weekLinkLabel).toBe("Full schedule");
        type(field("No more classes this week."), "That's all.");
        expect(last(onChange).emptyText).toBe("That's all.");
    });

    it("offers the class pack words only under By class (D19)", () => {
        render({});
        expect(() => field("See the class pack")).toThrow();
        const onChange = render({ variant: "byClass" });
        type(
            field("Coming often? A class pack covers these classes."),
            "Here most weeks?",
        );
        expect(last(onChange).packLine).toBe("Here most weeks?");
        type(field("See the class pack"), "Buy ten classes");
        expect(last(onChange).packLinkLabel).toBe("Buy ten classes");
    });
});
