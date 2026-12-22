import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Wordmark } from "./look-wordmark";

/** The business's name as a gym look's board sets it (DEC-317). */
describe("Wordmark", () => {
    it("splits the name into the mark and its line under a split look", () => {
        const html = renderToStaticMarkup(
            <Wordmark name=" Ironworks Strength Club " dress="ironworks" />,
        );
        expect(html).toBe(
            '<span data-site-wordmark="">Ironworks</span> <span data-site-wordmark-tag="">Strength Club</span>',
        );
    });

    it.each([
        ["a one-word name", "Ironworks", "ironworks"],
        ["Pulse, which sets the whole name", "Pulse Dance Studio", "pulse"],
        ["a frame look", "Asha Rao Studio", "live"],
        ["Classic", "Asha Rao Studio", undefined],
    ] as const)("keeps %s as it is", (_label, name, dress) => {
        expect(
            renderToStaticMarkup(<Wordmark name={name} dress={dress} />),
        ).toBe(name);
    });
});
