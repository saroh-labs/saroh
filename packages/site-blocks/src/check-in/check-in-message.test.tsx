import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CheckInMessage, startsWords } from "./check-in-scan";

describe("CheckInMessage", () => {
    it("asks for the desk's poster when /in has no key, never 'old code'", () => {
        const html = renderToStaticMarkup(
            <CheckInMessage kind="none" business="Iron Yard" />,
        );
        expect(html).toContain("Scan the poster by the desk");
        expect(html).not.toContain("Old code");
    });

    it("keeps the old-poster message for a replaced key", () => {
        const html = renderToStaticMarkup(
            <CheckInMessage kind="old" business="Iron Yard" />,
        );
        expect(html).toContain("Scan the new poster");
    });
});

describe("startsWords", () => {
    const now = new Date("2026-12-22T15:22:00Z");
    it("counts down to the class, as the board's card does", () => {
        expect(startsWords("2026-12-22T15:30:00Z", now)).toBe(
            "starts in 8 min",
        );
        expect(startsWords("2026-12-22T15:22:00Z", now)).toBe("starts now");
        expect(startsWords("2026-12-22T15:17:00Z", now)).toBe(
            "started 5 min ago",
        );
    });
});
