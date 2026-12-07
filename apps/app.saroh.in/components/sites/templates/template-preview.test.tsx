// @vitest-environment jsdom
/**
 * "See it as" in a template's preview (layout library U11): Complete opens
 * on the business's own trade, switches business in place, and says that
 * the site starts as the business's own whichever one is shown.
 */
import { completeProfile } from "@saroh/templates";
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Template } from "@/lib/sites/service";

import { TemplatePreview } from "./template-preview";

vi.mock("@/lib/sites/actions", () => ({
    readTemplatePreview: () => Promise.resolve(null),
}));

vi.setConfig({ testTimeout: 15_000 });

const COMPLETE: Template = {
    id: "complete",
    version: 1,
    name: "Complete",
    kinds: ["shop", "salon", "clinic"],
    uses: ["COMMERCE", "APPOINTMENTS"],
    colourways: [
        { id: "florist", name: "Florist", chips: ["0 0% 100%"] },
        { id: "salon", name: "Salon", chips: ["0 0% 90%"] },
        { id: "clinic", name: "Clinic", chips: ["0 0% 80%"] },
    ],
};

class NoResize {
    observe() {
        // jsdom has no layout.
    }
    unobserve() {
        // As above.
    }
    disconnect() {
        // As above.
    }
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubGlobal("ResizeObserver", NoResize);
    Element.prototype.scrollIntoView = () => undefined;
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = "";
});

function Preview({ trade }: { trade: "salon" | null }) {
    return (
        <TemplatePreview
            open
            groups={[{ key: "all", title: "All", templates: [COMPLETE] }]}
            templateId="complete"
            onTemplate={() => undefined}
            styleId=""
            onStyle={() => undefined}
            modules={null}
            details={{ status: "loading" }}
            trade={trade}
            suggested={null}
            footer={() => <button type="button">Choose Complete</button>}
            onClose={() => undefined}
            returnFocus={() => null}
        />
    );
}

const page = () => document.querySelector('[data-template-preview="complete"]');
const start = () =>
    document.querySelector("[data-template-profile-start]")?.textContent ?? "";

function seeAs(name: string) {
    const trigger = document.querySelector<HTMLElement>(
        "[data-template-profile]",
    );
    if (!trigger) throw new Error("no See it as");
    act(() => {
        trigger.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
    });
    const option = Array.from(
        document.querySelectorAll<HTMLElement>('[role="option"]'),
    ).find((o) => o.textContent.trim() === name);
    if (!option) throw new Error(`no option ${name}`);
    act(() => {
        option.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
    });
}

describe("See it as (layout library U11)", () => {
    const salon = completeProfile("salon");
    const clinic = completeProfile("clinic");
    if (!salon || !clinic) throw new Error("Complete has no profiles");

    it("opens a salon's preview on Salon, in its words, and says it starts as Salon", () => {
        act(() => root.render(<Preview trade="salon" />));
        expect(
            document
                .querySelector("[data-template-profile]")
                ?.getAttribute("data-template-profile"),
        ).toBe("salon");
        expect(page()?.textContent).toContain(salon.sample.name);
        expect(start()).toBe(
            `Your site starts as ${salon.name}, the one for your trade. The sample's words stay in the preview.`,
        );
    });

    it("switches to Clinic in place, and still starts as the business's own", () => {
        act(() => root.render(<Preview trade="salon" />));
        seeAs(clinic.name);
        expect(
            document
                .querySelector("[data-template-profile]")
                ?.getAttribute("data-template-profile"),
        ).toBe("clinic");
        expect(page()?.textContent).toContain(clinic.sample.name);
        expect(page()?.textContent).not.toContain(salon.sample.name);
        expect(start()).toContain(`You're seeing it as ${clinic.name}.`);
        expect(start()).toContain(`Your site starts as ${salon.name}`);
    });

    it("opens a business with no trade on the first", () => {
        act(() => root.render(<Preview trade={null} />));
        expect(start()).toContain("until your business has a trade set");
    });
});
