import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CheckInMessage } from "./check-in-scan";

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
