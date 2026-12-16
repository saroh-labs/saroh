import { DEFAULT_BUSINESS_LOOK } from "@saroh/email-blocks";

import { businessCodeEmail } from "./business-code-email";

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
});
