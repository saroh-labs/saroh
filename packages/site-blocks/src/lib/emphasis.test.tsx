import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Emphasised, emphasisParts } from "./emphasis";

describe("a heading's starred words (DEC-317)", () => {
    it("marks words wrapped in stars", () => {
        expect(emphasisParts("Train well. *Recover* better.")).toEqual([
            "Train well. ",
            { em: "Recover" },
            " better.",
        ]);
        expect(emphasisParts("Come and train, *then decide*.")).toEqual([
            "Come and train, ",
            { em: "then decide" },
            ".",
        ]);
        expect(emphasisParts("*Four* ways")).toEqual([{ em: "Four" }, " ways"]);
    });

    it("leaves stars that are not a pair round words as written", () => {
        for (const text of [
            "Rated 5* by 5* guests",
            "4 * 5 = 20",
            "A * lone star",
            "**",
            "Half *open",
            "word*inside* it",
        ]) {
            expect(emphasisParts(text)).toEqual([text]);
        }
    });

    it("draws plain text untouched, and keeps the stars as marks", () => {
        expect(renderToStaticMarkup(<Emphasised text="No marks here" />)).toBe(
            "No marks here",
        );
        expect(
            renderToStaticMarkup(<Emphasised text="Four ways *in*." />),
        ).toBe(
            'Four ways <em data-site-em="" class="not-italic"><span data-site-em-mark="">*</span>in<span data-site-em-mark="">*</span></em>.',
        );
    });

    it("escapes the words: no other markup gets through", () => {
        expect(
            renderToStaticMarkup(<Emphasised text="*<b>x</b>* & <i>y</i>" />),
        ).not.toMatch(/<b>|<i>/);
    });
});
