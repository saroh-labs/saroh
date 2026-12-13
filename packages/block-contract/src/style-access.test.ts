import { describe, expect, it } from "vitest";

import type { SitePalette } from "./palette";
import type { SiteAccountStyle } from "./site-account";
import type { SiteChrome } from "./site-chrome";
import type { StyleChoiceHeld } from "./style-access";
import {
    colourwayOfPalette,
    STYLE_ACCESS_FIXTURE as F,
    heldStyleIds,
    paidStyleParts,
    siteFreeStyles,
    STYLE_ACCESS_CASES,
} from "./style-access";
import type { TextStyles } from "./text-styles";

/** The one free/paid style rule the API's save and the app's panel run. */

const palette = (bg: string) => ({ bg }) as unknown as SitePalette;
const colourways = [
    { id: "first", palette: palette("#ffffff") },
    { id: "freed", palette: palette("#eeeeee") },
    { id: "paid", palette: palette("#dddddd") },
];
const template = {
    id: F.templateId,
    styles: F.colourwayIds.map((id) => ({
        id,
        style: { fontPair: F.ownPair },
    })),
};
const free = siteFreeStyles(F.lists, template, F.startColourway);
const stored: StyleChoiceHeld = {
    fontPair: F.ownPair,
    palette: palette("#ffffff"),
};

function next(kind: string, id: string): StyleChoiceHeld {
    if (kind === "look") return { ...stored, look: id as "live" };
    if (kind === "fontPair") return { ...stored, fontPair: id };
    return {
        ...stored,
        palette: colourways.find((c) => c.id === id)?.palette,
    };
}

describe("the shared style rule", () => {
    it.each(STYLE_ACCESS_CASES)("$name", (c) => {
        const parts = paidStyleParts(next(c.kind, c.id), {
            stored,
            liveLook: c.liveLook,
            templateId: F.templateId,
            colourways,
            free,
        });
        expect(parts.length > 0).toBe(c.refused);
    });

    it("never asks a plan for a header or footer layout (KTD-6b): free on every plan", () => {
        const chrome: SiteChrome = {
            header: "overPhoto",
            footer: "band",
            announcement: { text: "Open late on Friday" },
        };
        expect(
            paidStyleParts(
                { ...stored, chrome } as StyleChoiceHeld & {
                    chrome: SiteChrome;
                },
                { stored, templateId: F.templateId, colourways, free },
            ),
        ).toEqual([]);
    });

    it("never asks a plan for a customer account layout (KTD-8): free on every plan", () => {
        const account: SiteAccountStyle = {
            layout: "overview",
            signIn: "beside",
        };
        expect(
            paidStyleParts(
                { ...stored, account } as StyleChoiceHeld & {
                    account: SiteAccountStyle;
                },
                { stored, templateId: F.templateId, colourways, free },
            ),
        ).toEqual([]);
    });

    it("never asks a plan for a Google Font picked for text (DEC-295): free on every plan", () => {
        const text: TextStyles = {
            heading: { family: "Playfair Display", weight: 700 },
            body: { family: "Inter" },
        };
        expect(
            paidStyleParts(
                { ...stored, text } as StyleChoiceHeld & { text: TextStyles },
                { stored, templateId: F.templateId, colourways, free },
            ),
        ).toEqual([]);
    });

    it("always allows going back to Classic from a paid look", () => {
        expect(
            paidStyleParts(stored, {
                stored: { ...stored, look: "quiet" },
                templateId: F.templateId,
                colourways,
                free,
            }),
        ).toEqual([]);
    });

    it("holds the system font when no pair is saved, never a list's first", () => {
        expect(heldStyleIds({}, colourways).fontPair).toBe("system");
    });

    it("tells a colourway by its exact palette, and none without one", () => {
        expect(colourwayOfPalette(palette("#eeeeee"), colourways)).toBe(
            "freed",
        );
        expect(colourwayOfPalette(palette("#123456"), colourways)).toBe(null);
        expect(colourwayOfPalette(undefined, colourways)).toBe(null);
    });

    it("never charges a component style (DEC-237, KD4: free on every plan)", () => {
        const withComponents = {
            ...stored,
            components: { buttons: "square", cards: "raised" },
        } as StyleChoiceHeld;
        expect(
            paidStyleParts(withComponents, {
                stored,
                templateId: F.templateId,
                colourways,
                free,
            }),
        ).toEqual([]);
        // The paid kinds name no component (`StyleKind`).
        expect(Object.keys(heldStyleIds(withComponents, colourways))).toEqual(
            Object.keys(heldStyleIds(stored, colourways)),
        );
    });

    it("charges no colourway on a site with no template", () => {
        expect(
            paidStyleParts(next("colourway", "paid"), {
                stored,
                templateId: null,
                colourways,
                free,
            }),
        ).toEqual([]);
    });
});
