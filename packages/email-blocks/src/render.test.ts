import { describe, expect, it } from "vitest";

import type { EmailDocument } from "./blocks";
import { parseBusinessDocument } from "./blocks";
import { INK, WHITE, contrast, textOn } from "./colour";
import type { EmailBrand } from "./look";
import { DEFAULT_BUSINESS_LOOK, SAROH_LOOK } from "./look";
import { escapeHtml, renderBlocks, renderEmail, safeUrl } from "./render";

const brand: EmailBrand = {
    kind: "business",
    name: "Prana Yoga Studio",
    address: "2nd floor, 41 MG Road",
    website: "https://pranayoga.example.com",
    socials: [
        { label: "Instagram", url: "https://instagram.com/prana.example" },
    ],
};
const look = { ...DEFAULT_BUSINESS_LOOK, colour: "#8A3B2E" };

const invoice: EmailDocument = {
    subject: [
        { text: "Invoice " },
        { detail: "invoiceNumber" },
        { text: " from " },
        { detail: "businessName" },
    ],
    preview: [{ text: "Your invoice for " }, { detail: "item" }],
    blocks: [
        {
            type: "heading",
            id: "h",
            runs: [{ text: "Invoice " }, { detail: "invoiceNumber" }],
        },
        {
            type: "text",
            id: "t",
            paragraphs: [
                [
                    { text: "Hi " },
                    { detail: "firstName" },
                    { text: ", here it is." },
                ],
            ],
        },
        {
            type: "facts",
            id: "f",
            locked: true,
            rows: [{ label: "Due", detail: "dueDate" }],
            total: { label: "Amount due", detail: "amountDue" },
        },
        {
            type: "button",
            id: "b",
            locked: true,
            label: "View and pay",
            href: { detail: "payLink" },
        },
    ],
};
const details = {
    invoiceNumber: "INV-0142",
    businessName: "Prana Yoga Studio",
    item: "January batch",
    firstName: "Meera",
    dueDate: "5 Jan 2027",
    amountDue: "₹2,400.00",
    payLink: "{{secret_link}}",
};

describe("renderEmail", () => {
    it("fills details into subject, body and text", () => {
        const out = renderEmail({ look, brand, doc: invoice, details });
        expect(out.subject).toBe("Invoice INV-0142 from Prana Yoga Studio");
        expect(out.html).toContain("Hi Meera, here it is.");
        expect(out.html).toContain("₹2,400.00");
        expect(out.text).toContain("Amount due: ₹2,400.00");
        expect(out.html).toContain("Your invoice for January batch");
    });

    it("keeps send-time slots in links", () => {
        const out = renderEmail({ look, brand, doc: invoice, details });
        expect(out.html).toContain('href="{{secret_link}}"');
        expect(out.text).toContain("View and pay: {{secret_link}}");
    });

    it("escapes every word a business or customer typed", () => {
        const evil = { ...brand, name: '<script>x</script> & "co"' };
        const out = renderEmail({
            look,
            brand: evil,
            doc: invoice,
            details: { ...details, firstName: "<b>M</b>" },
        });
        expect(out.html).not.toContain("<script>");
        expect(out.html).not.toContain("<b>M</b>");
        expect(out.html).toContain("&lt;b&gt;M&lt;/b&gt;");
    });

    it("drops unsafe links", () => {
        expect(safeUrl("javascript:alert(1)")).toBeNull();
        expect(safeUrl("data:text/html,x")).toBeNull();
        expect(safeUrl("https://ok.example.com/a")).toBe(
            "https://ok.example.com/a",
        );
        expect(safeUrl("mailto:a@example.com")).toBe("mailto:a@example.com");
        expect(safeUrl("{{how_to_pay}}")).toBe("{{how_to_pay}}");
        const doc: EmailDocument = {
            subject: [{ text: "x" }],
            blocks: [
                {
                    type: "text",
                    id: "t",
                    paragraphs: [
                        [{ text: "click", href: "javascript:alert(1)" }],
                    ],
                },
            ],
        };
        expect(renderEmail({ look, brand, doc }).html).not.toContain(
            "javascript:",
        );
    });

    it("draws the initial when there is no logo, and the footer from Business", () => {
        const out = renderEmail({
            look,
            brand,
            doc: invoice,
            details,
            reason: "You have an account with Prana Yoga Studio.",
        });
        expect(out.html).toMatch(/>P<\/td>/);
        expect(out.html).toContain("2nd floor, 41 MG Road");
        expect(out.html).toContain("pranayoga.example.com");
        expect(out.html).toContain("Instagram");
        expect(out.text).toContain(
            "You have an account with Prana Yoga Studio.",
        );
    });

    it("draws Stop these emails only with an https stop link", () => {
        const stop = "https://saroh.app/stop/abc.def";
        const out = renderEmail({
            look,
            brand,
            doc: invoice,
            details,
            reason: "You're getting this because you booked with Prana Yoga Studio.",
            stopUrl: stop,
        });
        expect(out.html).toContain(
            `because you booked with Prana Yoga Studio. <a href="${stop}"`,
        );
        expect(out.html).toContain(">Stop these emails</a>");
        expect(out.text).toContain(`Stop these emails: ${stop}`);
        for (const bad of [undefined, "javascript:alert(1)", "mailto:a@b.c"]) {
            const none = renderEmail({
                look,
                brand,
                doc: invoice,
                stopUrl: bad,
            });
            expect(none.html).not.toContain("Stop these emails");
            expect(none.text).not.toContain("Stop these emails");
        }
    });

    it("never puts Saroh's mark on a business email, and always on Saroh's", () => {
        expect(
            renderEmail({ look, brand, doc: invoice, details }).html,
        ).not.toContain('alt="Saroh"');
        const saroh = renderEmail({
            look: SAROH_LOOK,
            brand: {
                kind: "saroh",
                name: "Saroh",
                logoUrl: "cid:saroh-logo",
                links: [{ label: "Help", url: "https://www.saroh.in/help" }],
            },
            doc: invoice,
            details,
            reason: "You're getting this because you asked.",
        });
        expect(saroh.html).toContain('<img src="cid:saroh-logo" alt="Saroh"');
        expect(saroh.html).toContain(
            'Saroh · <a href="https://www.saroh.in/help"',
        );
        expect(saroh.html).toContain(
            "You&#39;re getting this because you asked.",
        );
        expect(saroh.html).not.toContain("Team Saroh");
    });

    it("draws a business's cid: logo as nothing: inline logos are Saroh's alone", () => {
        const out = renderEmail({
            look,
            brand: { ...brand, logoUrl: "cid:saroh-logo" },
            doc: invoice,
            details,
        });
        expect(out.html).not.toContain("cid:");
    });

    it("a detail named like a built-in renders as nothing, never throws", () => {
        const out = renderEmail({
            look,
            brand,
            doc: { subject: [{ detail: "constructor" }], blocks: [] },
            details: {},
        });
        expect(out.subject).toBe("");
    });

    it("missing details render as nothing", () => {
        const out = renderEmail({ look, brand, doc: invoice, details: {} });
        expect(out.subject).toBe("Invoice  from");
        expect(out.html).not.toContain("undefined");
    });

    it("passes trusted HTML through and turns it into text", () => {
        const doc: EmailDocument = {
            subject: [{ text: "Booked" }],
            blocks: [
                {
                    type: "trusted",
                    id: "x",
                    html: '<p>Hi Meera,</p><p><a href="https://x.example.com">See it</a></p>',
                },
            ],
        };
        const out = renderEmail({ look, brand, doc });
        expect(out.html).toMatch(
            /<div style="font:16px\/1\.6 [^"]+"><p style="margin:0 0 16px">Hi Meera,<\/p><p style="margin:0 0 16px"><a style="color:#[0-9A-Fa-f]{6}" href="https:\/\/x\.example\.com">See it<\/a>/,
        );
        expect(out.text).toContain("See it (https://x.example.com)");
    });
});

describe("button words stay readable", () => {
    it("pick white or ink by contrast", () => {
        expect(textOn("#8A3B2E")).toBe(WHITE);
        expect(textOn("#F2C94C")).toBe(INK);
        for (const c of [
            "#8A3B2E",
            "#F2C94C",
            "#2F5D4E",
            "#FFFFFF",
            "#000000",
            "#DA8C16",
        ]) {
            expect(contrast(c, textOn(c))).toBeGreaterThanOrEqual(4.5);
        }
    });
});

describe("parseBusinessDocument", () => {
    it("refuses trusted HTML from a business", () => {
        expect(() =>
            parseBusinessDocument({
                subject: [{ text: "x" }],
                blocks: [{ type: "trusted", id: "a", html: "<p>x</p>" }],
            }),
        ).toThrow();
        expect(parseBusinessDocument(invoice).blocks).toHaveLength(4);
    });
});

describe("escapeHtml", () => {
    it("escapes the five characters", () => {
        expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
            "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
        );
    });
});

describe("renderBlocks", () => {
    const doc: EmailDocument = {
        subject: [{ text: "Invoice " }, { detail: "number" }],
        blocks: [
            {
                type: "text",
                id: "t",
                paragraphs: [
                    [{ text: "Hi " }, { detail: "firstName" }],
                    [{ detail: "packLine" }],
                ],
            },
            {
                type: "facts",
                id: "f",
                locked: true,
                rows: [
                    { label: "Invoice", detail: "number" },
                    { label: "Due", detail: "dueOn" },
                ],
                total: { label: "Amount", detail: "total" },
            },
            {
                type: "button",
                id: "b",
                locked: true,
                label: "Open invoice",
                href: { detail: "payLink" },
            },
        ],
    };
    const out = renderBlocks({
        look,
        brand,
        doc,
        details: {
            number: "INV-7",
            firstName: "<Meera>",
            total: "₹2,400",
            dueOn: "",
            payLink: "{{secret_link}}",
        },
    });

    it("draws the blocks with no frame", () => {
        expect(out.html).not.toContain("<!doctype");
        expect(out.html).not.toContain("Prana Yoga Studio");
        expect(out.html).toContain("&lt;Meera&gt;");
        expect(out.subject).toBe("Invoice INV-7");
    });

    it("keeps a send-time slot as the button's link", () => {
        expect(out.html).toContain('href="{{secret_link}}"');
        expect(out.text).toContain("Open invoice: {{secret_link}}");
    });

    it("leaves out a paragraph and a fact row whose details are empty", () => {
        expect(out.html).not.toContain(">Due<");
        expect(out.text).not.toContain("Due:");
        expect(out.html.match(/<p /g)).toHaveLength(1);
    });
});

describe("details a case doesn't have", () => {
    const doc: EmailDocument = {
        subject: [{ text: "Hi" }],
        blocks: [
            { type: "note", id: "q", paragraphs: [[{ detail: "quote" }]] },
            {
                type: "button",
                id: "b",
                label: "See your booking",
                href: { detail: "link" },
            },
        ],
    };
    const draw = (details: Record<string, string>) =>
        renderBlocks({ look: DEFAULT_BUSINESS_LOOK, brand, doc, details });

    it("draws no button with no link, and no note with no words", () => {
        const out = draw({ quote: "", link: "" });
        expect(out.html).toBe("\n");
        expect(out.text.trim()).toBe("");
    });

    it("keeps a detail's own lines as lines", () => {
        const out = draw({
            quote: "Do you open\non <Sundays>?",
            link: "https://example.com/b",
        });
        expect(out.html).toContain("Do you open<br>on &lt;Sundays&gt;?");
        expect(out.html).toContain('href="https://example.com/b"');
    });
});

describe("the header's logo", () => {
    const render = (logoUrl: string | null) =>
        renderEmail({ look, brand: { ...brand, logoUrl }, doc: invoice }).html;

    it("draws an https logo in place of the name", () => {
        const html = render("https://media.saroh.in/logo.png");
        expect(html).toContain('src="https://media.saroh.in/logo.png"');
        expect(html).not.toMatch(/font:600 18px[^>]*>Prana Yoga Studio</);
    });

    it("keeps the name beside the initial when the logo can't be drawn", () => {
        const html = render("http://media.example.com/logo.png");
        expect(html).not.toContain("<img");
        expect(html).toMatch(/font:600 18px[^>]*>Prana Yoga Studio</);
    });
});
