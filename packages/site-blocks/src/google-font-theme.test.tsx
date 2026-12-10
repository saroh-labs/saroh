import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SiteTheme } from "./site-theme";

const MEDIA = "/_fonts/google/playfair-display";
const FILES = [
    {
        family: "Playfair Display",
        category: "serif",
        faces: [
            {
                weight: 400,
                style: "normal",
                unicodeRange: "U+0000-00FF, U+0131",
                url: `${MEDIA}/400-normal-latin.woff2`,
            },
            {
                weight: 700,
                style: "normal",
                unicodeRange: "U+0000-00FF",
                url: `${MEDIA}/700-normal-latin.woff2`,
            },
        ],
    },
];

function css(props: Parameters<typeof SiteTheme>[0]): string {
    return render(<SiteTheme {...props} />).container.textContent;
}

/** Any Google family as a role's face (DEC-295), from Saroh's storage. */
describe("SiteTheme: chosen Google families", () => {
    const variables = {
        "--site-bg": "0 0% 100%",
        "--site-font-heading": "google:Playfair Display",
    };

    it("writes @font-face rules from Saroh's URLs and the role's stack", () => {
        const out = css({ variables, fonts: FILES });
        expect(out).toContain('font-family: "Playfair Display"');
        expect(out).toContain(`src: url("${MEDIA}/400-normal-latin.woff2")`);
        expect(out).toContain("font-display: swap");
        expect(out).toContain("unicode-range: U+0000-00FF, U+0131");
        expect(out).toMatch(/--site-font-heading: "Playfair Display", Georgia/);
    });

    it("writes only same-origin mirror paths, whatever a snapshot says", () => {
        const hostile = [
            {
                ...FILES[0],
                faces: [
                    {
                        ...FILES[0].faces[0],
                        url: "https://fonts.gstatic.com/s/x/1.woff2",
                    },
                    {
                        ...FILES[0].faces[0],
                        url: 'https://media.example.com/a.woff2"); } body { x: url("',
                    },
                    {
                        ...FILES[0].faces[0],
                        url: "https://media.example.com/_fonts/google/playfair-display/400-normal-latin.woff2",
                    },
                    {
                        ...FILES[0].faces[0],
                        url: "/_fonts/google/../../x/400-normal-latin.woff2",
                    },
                ],
            },
        ];
        const out = css({ variables, fonts: hostile });
        expect(out).not.toMatch(/googleapis|gstatic/);
        expect(out).not.toContain("body { x");
        expect(out).not.toContain("@font-face");
        // The role still gets its family and fallback stack.
        expect(out).toMatch(/--site-font-heading: "Playfair Display", Georgia/);
    });

    it("writes only the families the variables use", () => {
        const out = css({
            variables: { "--site-bg": "0 0% 100%" },
            fonts: FILES,
        });
        expect(out).not.toContain("@font-face");
    });

    it("leaves an unstyled site's stylesheet byte for byte as it was", () => {
        expect(css({ fonts: FILES })).toBe(css({}));
        expect(css({ variables: { "--site-bg": "0 0% 100%" } })).toBe(
            css({ variables: { "--site-bg": "0 0% 100%" }, fonts: FILES }),
        );
    });

    it("refuses a family name that could break out of the stylesheet", () => {
        const out = css({
            variables: { "--site-font-heading": 'google:x"; } * { color: red' },
            fonts: FILES,
        });
        expect(out).not.toContain("color: red");
    });
});
