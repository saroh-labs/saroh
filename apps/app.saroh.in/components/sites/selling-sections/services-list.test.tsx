// @vitest-environment jsdom
/**
 * The services list's display options in the inspector (round 2 G16): Show
 * as, Descriptions, Prices and each service's button, as the Site Editor
 * design draws a bound list. Which services, and their prices, stay the
 * business's: nothing here types one.
 *
 * `react-dom/client` + `act` directly, as `plans.test.tsx` does.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Section, ServicesListContent } from "@/lib/sites/service";

import { ServicesListFields } from "./services-list";

vi.mock("@/components/shared/fields/media-picker", () => ({
    MediaPicker: ({ label }: { label: string }) => (
        <button type="button">{label}</button>
    ),
}));

vi.mock("next/link", () => ({
    default: ({
        children,
        href,
    }: {
        children: React.ReactNode;
        href: string;
    }) => <a href={href}>{children}</a>,
}));

let root: Root;
let host: HTMLDivElement;

type ServicesListSection = Extract<Section, { type: "servicesList" }>;

function render(content: Partial<ServicesListContent>) {
    const onChange = vi.fn<(next: Section) => void>();
    const section: ServicesListSection = {
        key: "sec_services",
        type: "servicesList",
        contractVersion: 1,
        content: { serviceIds: ["svc_cut"], ...content },
    };
    act(() => {
        root.render(
            <ServicesListFields
                section={section}
                pages={[]}
                services={{
                    status: "ready",
                    services: [
                        { id: "svc_cut", name: "Cut", status: "ACTIVE" },
                    ],
                }}
                onChange={onChange}
            />,
        );
    });
    return onChange;
}

function lastContent(onChange: ReturnType<typeof render>): ServicesListContent {
    const next = onChange.mock.calls.at(-1)?.[0];
    if (next?.type !== "servicesList") throw new Error("No change");
    return next.content;
}

/** One answer of a labelled choice ("Prices" › "Hide"). */
function choice(label: string, answer: string): HTMLElement {
    const group = Array.from(
        host.querySelectorAll<HTMLElement>('[role="group"]'),
    ).find((g) => g.firstElementChild?.textContent.trim() === label);
    if (!group) throw new Error(`No "${label}" choice`);
    const found = Array.from(group.querySelectorAll("button")).find(
        (b) => b.textContent.trim() === answer,
    );
    if (!found) throw new Error(`No "${answer}" in "${label}"`);
    return found;
}

function click(el: HTMLElement) {
    act(() => {
        el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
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

describe("the services list's display options (G16)", () => {
    it("reads an untouched section as the list it has always been", () => {
        render({});
        expect(choice("Show as", "List").getAttribute("aria-pressed")).toBe(
            "true",
        );
        for (const label of ["Descriptions", "Prices"]) {
            expect(choice(label, "Show").getAttribute("aria-pressed")).toBe(
                "true",
            );
        }
        // A service has no photo to show or hide.
        expect(host.textContent).not.toContain("Photos");
    });

    it("switches Services to a list without prices, storing the list as absent", () => {
        // An older section that chose cards under the list look.
        const onChange = render({
            layout: "cards",
            variant: "default",
        } as Partial<ServicesListContent>);
        click(choice("Show as", "List"));
        expect(lastContent(onChange)).toEqual({
            serviceIds: ["svc_cut"],
            variant: "default",
            layout: undefined,
        });

        const prices = render({});
        click(choice("Prices", "Hide"));
        expect(lastContent(prices)).toEqual({
            serviceIds: ["svc_cut"],
            showPrices: false,
        });
    });

    it("shows services as cards (the Cards look) without descriptions", () => {
        const onChange = render({});
        click(choice("Show as", "Cards"));
        expect(lastContent(onChange)).toMatchObject({
            variant: "cards",
            layout: undefined,
        });
        click(choice("Descriptions", "Hide"));
        expect(lastContent(onChange).showDescriptions).toBe(false);
    });

    it("writes each service's button, and empty keeps its own Book", () => {
        const buttonField = () => {
            const found = Array.from(
                host.querySelectorAll<TextField>("input, textarea"),
            ).find((i) => i.placeholder === "Choose a time");
            if (!found) throw new Error("No button field");
            return found;
        };
        const onChange = render({});
        type(buttonField(), "Choose a time");
        expect(lastContent(onChange).buttonLabel).toBe("Choose a time");

        const cleared = render({ buttonLabel: "Reserve" });
        type(buttonField(), "");
        expect(lastContent(cleared).buttonLabel).toBeUndefined();
        expect(host.textContent).toContain("keep each service's own “Book”");
    });

    it("keeps the section's own button below the list", () => {
        render({});
        expect(host.textContent).toContain("Button below the list");
    });
});

describe("the menu look's headings (DEC-237)", () => {
    it("adds a heading and puts a service under it", () => {
        const onChange = render({
            variant: "menu",
        } as Partial<ServicesListContent>);
        expect(host.textContent).not.toContain("Show as");
        const add = Array.from(host.querySelectorAll("button")).find(
            (b) => b.textContent.trim() === "Add a heading",
        );
        if (!add) throw new Error("No Add a heading");
        click(add);
        expect(lastContent(onChange).groups).toEqual([
            { name: "", serviceIds: [] },
        ]);

        const named = render({
            variant: "menu",
            groups: [{ name: "Hair", serviceIds: [] }],
        } as Partial<ServicesListContent>);
        const toggle = host.querySelector<HTMLElement>('[role="switch"]');
        if (!toggle) throw new Error("No service switch");
        click(toggle);
        expect(lastContent(named).groups).toEqual([
            { name: "Hair", serviceIds: ["svc_cut"] },
        ]);
    });
});

describe("the Next open look's words (5 Dec)", () => {
    const field = (placeholder: string) => {
        const found = Array.from(
            host.querySelectorAll<TextField>("input, textarea"),
        ).find((i) => i.placeholder === placeholder);
        if (!found) throw new Error(`No "${placeholder}" field`);
        return found;
    };

    it("writes the nothing-open line and Ask's words, empty keeping today's", () => {
        const onChange = render({
            variant: "nextOpen",
        } as Partial<ServicesListContent>);
        type(field("No open times in the next two weeks."), "Fully booked.");
        expect(lastContent(onChange).nothingOpenText).toBe("Fully booked.");
        type(field("Ask"), "Message us");
        expect(lastContent(onChange).askLabel).toBe("Message us");

        const cleared = render({
            variant: "nextOpen",
            askLabel: "Message us",
        } as Partial<ServicesListContent>);
        type(field("Ask"), " ");
        expect(lastContent(cleared).askLabel).toBeUndefined();
    });

    it("offers them only under Next open", () => {
        render({});
        expect(host.textContent).not.toContain("When nothing is open");
    });
});

describe("the photo cards look's photos (DEC-317)", () => {
    it("offers a photo for each chosen service, and its description", () => {
        const onChange = render({
            variant: "photoCards",
            imageBrief: "Someone mid-lift",
            photos: [
                {
                    serviceId: "svc_cut",
                    image: { src: "https://media.example.test/a.jpg" },
                },
            ],
        } as Partial<ServicesListContent>);
        expect(host.textContent).toContain("Photo for Cut");
        const alt = host.querySelector<TextField>(
            'input[aria-label="Describe the photo for Cut"]',
        );
        if (!alt) throw new Error("No description field");
        type(alt, "A coach spotting a squat");
        expect(lastContent(onChange).photos).toEqual([
            {
                serviceId: "svc_cut",
                image: {
                    src: "https://media.example.test/a.jpg",
                    alt: "A coach spotting a squat",
                },
            },
        ]);
        const remove = host.querySelector<HTMLElement>(
            'button[aria-label="Remove the photo for Cut"]',
        );
        if (!remove) throw new Error("No Remove");
        click(remove);
        expect(lastContent(onChange).photos).toBeUndefined();
    });

    it("offers them only under Photo cards", () => {
        render({});
        expect(host.textContent).not.toContain("Photo for Cut");
    });
});
