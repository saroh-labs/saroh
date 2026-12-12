import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { InvoiceCopyActions } from "./download-pdf-button";

/**
 * A receipt's copy (plan 2026-12-07-001 U14, board A): Download PDF first,
 * the page's main button, with Print beside it. The pay page keeps its
 * quieter pair.
 */
describe("InvoiceCopyActions", () => {
    it("a receipt: Download PDF first, as the main button, then Print", () => {
        const html = renderToStaticMarkup(
            <InvoiceCopyActions
                pdfHref="/account/receipts/inv_1/pdf"
                number="RC-0001"
                primary
            />,
        );
        const pdf = html.indexOf("Download PDF");
        const print = html.indexOf("Print or save as PDF");
        expect(pdf).toBeGreaterThan(-1);
        expect(print).toBeGreaterThan(pdf);
        // The main button wears what the quieter pair doesn't.
        expect(html).not.toBe(
            renderToStaticMarkup(
                <InvoiceCopyActions
                    pdfHref="/account/receipts/inv_1/pdf"
                    number="RC-0001"
                />,
            ),
        );
    });
});
