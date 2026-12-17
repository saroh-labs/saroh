import { DEFAULT_BUSINESS_LOOK, renderEmail } from "@saroh/email-blocks";

import { isEditableMessage } from "./defaults";
import { EMAIL_GROUPS } from "./kinds";
import { lookOnlyPreview, SAMPLE_CODE } from "./look-only-preview";

const sample = {
    business: "Rye <&> Co.",
    currency: "INR",
    timeZone: "Asia/Kolkata",
    now: new Date("2026-12-17T05:30:00.000Z"),
};

const lookOnly = [
    ...new Set(
        EMAIL_GROUPS.flatMap((g) =>
            g.rows.flatMap((r) => r.messages.map((m) => m.key)),
        ),
    ),
].filter((k) => !isEditableMessage(k));

describe("a look-only email's preview", () => {
    it.each(lookOnly)(
        "%s draws today's words with the business's name, no slot left",
        (key) => {
            const doc = lookOnlyPreview(key, sample);
            expect(doc).not.toBeNull();
            const out = renderEmail({
                look: DEFAULT_BUSINESS_LOOK,
                brand: { kind: "business", name: sample.business },
                doc: doc!,
                details: { code: SAMPLE_CODE },
            });
            expect(out.subject.length).toBeGreaterThan(0);
            expect(out.html).not.toContain("{{");
            expect(out.html).not.toContain("<&>");
        },
    );

    it("has nothing for the invoice family: they have documents", () => {
        expect(lookOnlyPreview("INVOICE_SENT", sample)).toBeNull();
    });
});
