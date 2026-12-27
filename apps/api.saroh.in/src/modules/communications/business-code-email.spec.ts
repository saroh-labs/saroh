import { DEFAULT_BUSINESS_LOOK } from "@saroh/email-blocks";

import { businessCodeEmail } from "./business-code-email";
import { defaultDocument } from "./customer-emails/defaults";

describe("businessCodeEmail", () => {
    it("is the business's email: its frame, the code whole, no Saroh mark", () => {
        const mail = businessCodeEmail(
            {
                brand: { kind: "business", name: "Prana Yoga Studio" },
                look: { ...DEFAULT_BUSINESS_LOOK, colour: "#8A3B2E" },
            },
            { code: "482913", businessName: "Prana Yoga Studio", minutes: 10 },
        );
        expect(mail.subject).toBe("Your code for Prana Yoga Studio");
        expect(mail.html).toContain(">482913<");
        expect(mail.text).toContain("482913");
        expect(mail.html).not.toContain("saroh<span");
        expect(mail.html).not.toContain("via Saroh");
    });

    const framing = {
        brand: { kind: "business" as const, name: "Prana Yoga Studio" },
        look: DEFAULT_BUSINESS_LOOK,
    };
    const details = {
        code: "482913",
        businessName: "Prana Yoga Studio",
        minutes: 10,
    };

    it("goes in the business's published words, the code from the send only", () => {
        const doc = defaultDocument("SIGN_IN_CODE");
        doc.subject = [{ text: "Sign in to Prana" }];
        const mail = businessCodeEmail(framing, details, doc);
        expect(mail.subject).toBe("Sign in to Prana");
        expect(mail.html).toContain(">482913<");
        expect(mail.html).toContain("expires in 10 minutes");
    });

    it("falls back to Saroh's words when stored words move the code out of its block", () => {
        const doc = defaultDocument("SIGN_IN_CODE");
        doc.subject = [{ text: "Sign in " }, { detail: "code" }];
        expect(businessCodeEmail(framing, details, doc).subject).toBe(
            "Your code for Prana Yoga Studio",
        );
        const gone = defaultDocument("SIGN_IN_CODE");
        gone.blocks = gone.blocks.filter((b) => b.type !== "code");
        expect(businessCodeEmail(framing, details, gone).html).toContain(
            ">482913<",
        );
    });
});
