import { describe, expect, it } from "vitest";

import { HOME_STORY, storyHeadline } from "./story-headlines";

describe("story headlines for share cards", () => {
    it("are the story pages' own headlines", () => {
        expect(storyHeadline("gyms")).toBe(
            "Members pay on their own. You stop chasing fees.",
        );
        expect(storyHeadline("salons")).toBe(
            "Clients book themselves. Your phone stays quiet.",
        );
        expect(storyHeadline("clinics")).toBe(
            "Patients book their slot. No token queue.",
        );
        expect(storyHeadline("shops")).toBe(
            "Orders come in complete. You stop selling in DMs.",
        );
        expect(HOME_STORY.title).toBe(
            "Run your gym, salon, clinic or shop from one link.",
        );
    });

    it("leaves pages without a story to their file", () => {
        expect(storyHeadline("florists")).toBeNull();
    });
});
