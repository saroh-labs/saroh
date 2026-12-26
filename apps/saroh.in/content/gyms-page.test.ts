import { afterEach, describe, expect, it, vi } from "vitest";

import { GYMS_SEO, gymsPage } from "./gyms-page";
import { storyHeadline } from "./story-headlines";

const env = vi.hoisted(() => ({ NEXT_PUBLIC_GYMS_PAGE: "off" }));
vi.mock("@/lib/browser/env", () => ({ browserEnv: env }));

describe("/for/gyms", () => {
    afterEach(() => {
        env.NEXT_PUBLIC_GYMS_PAGE = "off";
    });

    it("keeps the story page's headline on share cards until it is on", () => {
        expect(storyHeadline("gyms")).not.toBe(gymsPage.hero.title);
        env.NEXT_PUBLIC_GYMS_PAGE = "on";
        expect(storyHeadline("gyms")).toBe(gymsPage.hero.title);
    });

    it("fits a search result, and names no plan's limit", () => {
        expect(GYMS_SEO.description.length).toBeLessThanOrEqual(155);
        expect(JSON.stringify([gymsPage.faq, gymsPage.prices])).not.toMatch(
            /₹|\d+ (online )?bookings/,
        );
    });
});
