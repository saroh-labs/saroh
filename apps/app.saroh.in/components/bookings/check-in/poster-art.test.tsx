import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CheckInLook, PosterBrand } from "@/lib/check-in/types";
import { RECOMMENDED_LOOK } from "@/lib/check-in/words";

import { PosterArt } from "./poster-art";
import { ScanPagePreview } from "./scan-page-preview";

const BRAND: PosterBrand = {
    variables: {
        "--site-hero-bg": "0 0% 5%",
        "--site-hero-fg": "40 20% 93%",
        "--site-accent": "73 100% 61%",
    },
    look: null,
    logoUrl: "https://media.example.com/logo.png",
    photoUrl: "https://media.example.com/hero.jpg",
};

function poster(change: Partial<CheckInLook["poster"]> = {}) {
    return { ...RECOMMENDED_LOOK.poster, ...change };
}

const draw = (p: CheckInLook["poster"], brand: PosterBrand | null) =>
    renderToStaticMarkup(
        <PosterArt
            poster={p}
            business="Iron Yard"
            link="https://iron.example.com/in?k=abc"
            origin="https://iron.example.com"
            brand={brand}
        />,
    );

const images = (html: string) =>
    Array.from(html.matchAll(/<img[^>]*src="([^"]+)"/g), (m) => m[1]);

describe("PosterArt in the business's look (DEC-313)", () => {
    it("draws the brand poster in the site's colours, with its logo and hero photo", () => {
        const html = draw(poster({ style: "brand", showPhoto: true }), BRAND);
        expect(html).toContain('data-poster-brand="site"');
        expect(html).toContain("bg-site-hero-bg");
        expect(html).toContain("--site-accent");
        expect(images(html)).toEqual([BRAND.photoUrl, BRAND.logoUrl]);
        // Never Saroh's ink and cream.
        expect(html).not.toContain("bg-foreground");
    });

    it("leaves the photo out when the business hides it", () => {
        const html = draw(poster({ style: "brand", showPhoto: false }), BRAND);
        expect(images(html)).toEqual([BRAND.logoUrl]);
    });

    it("keeps the plain sheet black on white, whatever the site", () => {
        const html = draw(poster({ style: "plain" }), BRAND);
        expect(html).not.toContain("data-poster-brand");
        expect(images(html)).toEqual([]);
    });

    it("draws the scan page preview in the site's look", () => {
        const html = renderToStaticMarkup(
            <ScanPagePreview
                page={RECOMMENDED_LOOK.scanPage}
                business="Iron Yard"
                brand={BRAND}
            />,
        );
        expect(html).toContain('data-scan-brand="site"');
        expect(html).toContain("bg-site-bg");
    });
});
