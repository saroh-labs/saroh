// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
    galleryChips,
    galleryTemplates,
    templatesPage as page,
} from "@/content/templates";
import { HIDDEN_FOR_NEW_SITES } from "@saroh/templates";

import { generateStaticParams } from "./[slug]/page";
import TemplatesPage from "./page";

/**
 * /templates (Resources plan U6, industry templates U13): a 404 before
 * early access's day in India unless a preview asks; from that day the
 * gallery's templates as cards, chips only for kinds with one, the sample
 * note, and the band.
 */
const mocked = vi.hoisted(() => {
    // The gallery's switch is on (DEC-135), as local dev and the dev site.
    const ON: Record<string, string | undefined> = {
        NEXT_PUBLIC_TEMPLATES: "on",
    };
    return { env: ON, ON };
});
vi.mock("@/env", () => mocked);
vi.mock("next/link", () => ({
    default: ({
        href,
        children,
        ...props
    }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
        <a href={href} {...props}>
            {children}
        </a>
    ),
}));
vi.mock("next/navigation", () => ({
    notFound: () => {
        throw new Error("NEXT_NOT_FOUND");
    },
}));

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    mocked.env = mocked.ON;
});

function renderAt(iso: string) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(iso));
    return render(<TemplatesPage />);
}

/** What a new site may start from (DEC-295, DEC-317). */
const OFFERED = ["complete", "ironworks", "ring", "flow", "pulse", "club"];

describe("/templates", () => {
    it("names no template hidden for new sites, and gives none a page (DEC-295)", () => {
        expect(galleryTemplates().map((t) => t.id)).toEqual(OFFERED);
        expect(generateStaticParams()).toEqual(
            OFFERED.map((slug) => ({ slug })),
        );
        const words = JSON.stringify(page.seo);
        for (const id of HIDDEN_FOR_NEW_SITES) {
            expect(words).not.toMatch(new RegExp(`\\b${id}\\b`, "i"));
        }
    });

    it("is a 404 at 23:59 in India on 16 Oct", () => {
        expect(() => renderAt("2026-10-16T18:29:00Z")).toThrow(
            "NEXT_NOT_FOUND",
        );
    });

    it("is a 404 with its switch off or unset, after its day and on a preview (DEC-135)", () => {
        mocked.env = {};
        expect(() => renderAt("2026-10-20T06:00:00Z")).toThrow(
            "NEXT_NOT_FOUND",
        );
        mocked.env = { NEXT_PUBLIC_TEMPLATES: "off", RESOURCES_PREVIEW: "1" };
        expect(() => renderAt("2026-10-20T06:00:00Z")).toThrow(
            "NEXT_NOT_FOUND",
        );
    });

    it("shows on a preview before its day, with the pre-launch band", () => {
        mocked.env = { ...mocked.ON, RESOURCES_PREVIEW: "1" };
        renderAt("2026-10-10T06:00:00Z");
        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Pick a site that looks like your business.",
            }),
        ).toBeTruthy();
        expect(
            screen.getByRole("heading", {
                level: 2,
                name: "Pick one now. It's ready for you on 17 Oct.",
            }),
        ).toBeTruthy();
    });

    // Complete only (DEC-295): the others are hidden for new sites, their
    // pages kept but unlisted.
    it("lists the template a new site starts from as a card linking to its page, from 17 Oct", () => {
        renderAt("2026-10-16T18:31:00Z");
        const cards = Array.from(
            document.querySelectorAll("[data-template]"),
        ).map((a) => a.getAttribute("data-template"));
        expect(cards).toEqual(OFFERED);
        expect(
            document
                .querySelector('[data-template="complete"]')
                ?.getAttribute("href"),
        ).toBe("/templates/complete");
        expect(
            screen.getByText(/Every business shown is a sample/),
        ).toBeTruthy();
        expect(screen.getByText(/^Six templates/)).toBeTruthy();
        // The pre-launch line is gone on the day.
        expect(screen.queryByText(/ready for you on 17 Oct/)).toBeNull();
        // No Saroh plan or its fact (a sample's own "Plans" block is not one).
        expect(
            screen.queryByText(/^Plan$|\b(Free|Grow|Pro) plan\b/),
        ).toBeNull();
    });

    it("filters by kind, with chips only for kinds that have a template", () => {
        renderAt("2026-10-16T18:31:00Z");
        const group = screen.getByRole("group", { name: "Kind of business" });
        const chips = Array.from(group.querySelectorAll("button")).map(
            (b) => b.textContent,
        );
        expect(chips).toEqual([
            "All",
            ...galleryChips(galleryTemplates()).map((k) => k.label),
        ]);
        fireEvent.click(screen.getByRole("button", { name: "Creators" }));
        expect(
            screen
                .getByRole("button", { name: "Creators" })
                .getAttribute("aria-pressed"),
        ).toBe("true");
        const shown = Array.from(
            document.querySelectorAll("[data-template]"),
        ).map((a) => a.getAttribute("data-template"));
        expect(shown).toEqual(["complete"]);
        fireEvent.click(screen.getByRole("button", { name: "All" }));
        expect(document.querySelectorAll("[data-template]")).toHaveLength(
            OFFERED.length,
        );
    });

    it("its band's button is the waitlist's, from the one CTA builder", () => {
        renderAt("2026-10-16T18:31:00Z");
        const button = screen.getByRole("link", { name: "Join the waitlist" });
        expect(button.getAttribute("href")).toBe(
            "/waitlist?src=templates-band",
        );
    });
});
