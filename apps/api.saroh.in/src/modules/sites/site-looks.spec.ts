import { templateOwnLook } from "./site-looks";

/** A gym look's template carries its look without `SITE_LOOKS` (DEC-317). */
describe("templateOwnLook", () => {
    it.each(["ironworks", "ring", "flow", "pulse", "club"])(
        "gives the %s template its own look",
        (id) => {
            expect(templateOwnLook(id)).toBe(id);
        },
    );

    it.each(["gym", "salon", "starter", "nope"])(
        "gives %s none, so its look stays behind the flag",
        (id) => {
            expect(templateOwnLook(id)).toBeUndefined();
        },
    );
});
