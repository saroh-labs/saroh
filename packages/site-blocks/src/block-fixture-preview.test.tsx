import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BlockFixturePreview } from "./block-fixture-preview";

describe("a layout's picture", () => {
    it("draws the section's own words in the layout, the example elsewhere", () => {
        const { container } = render(
            <BlockFixturePreview
                type="hero"
                variant="centered"
                own={{ heading: "Tools for the trade", variant: "split" }}
            />,
        );
        expect(container.textContent).toContain("Tools for the trade");
        expect(container.textContent).not.toContain("Fresh bread");
    });

    it("draws a saved button, which carries an action, not a link", () => {
        const { container } = render(
            <BlockFixturePreview
                type="hero"
                variant="centered"
                own={{
                    heading: "Tools for the trade",
                    cta: {
                        label: "Browse the catalogue",
                        action: { kind: "url", href: "/products" },
                    },
                }}
            />,
        );
        expect(container.textContent).toContain("Browse the catalogue");
    });

    it("draws a saved button over an example whose button is a call", () => {
        const { container } = render(
            <BlockFixturePreview
                type="cta"
                variant="quiet"
                own={{ label: "Open a trade account", href: "/contact" }}
            />,
        );
        expect(container.textContent).toContain("Open a trade account");
    });

    it("draws the example alone at add time", () => {
        const { container } = render(
            <BlockFixturePreview type="hero" variant="centered" />,
        );
        expect(container.textContent).not.toContain("Tools for the trade");
        expect(container.textContent).toContain("Fresh bread");
    });
});
