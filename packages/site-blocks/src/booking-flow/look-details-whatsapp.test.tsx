import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LookDetails } from "./look-details";

/**
 * "Send me updates on WhatsApp" on Your details (DEC-306, WA6): offered
 * only while the business has WhatsApp connected, and never ticked for the
 * customer.
 */
function details(
    whatsapp: { on: boolean; onChange: (on: boolean) => void } | null,
) {
    return render(
        <LookDetails
            ids="b"
            business="Prana Yoga"
            customer={{ email: "asha.kumar@example.com", name: "Asha Kumar" }}
            name=""
            touched={false}
            signingOut={false}
            onName={vi.fn()}
            onNotYou={vi.fn()}
            signIn={{
                options: {
                    businessName: "Prana Yoga",
                    phone: null,
                    challenge: { required: false, siteKey: null },
                },
                api: { requestCode: vi.fn(), verifyCode: vi.fn() },
            }}
            codeRef={{ current: null }}
            onSignedIn={vi.fn()}
            phone=""
            onPhone={vi.fn()}
            whatsapp={whatsapp}
            where={{
                asksWhere: false,
                where: "IN_PERSON",
                onlyWhere: null,
                note: "",
                onWhere: vi.fn(),
                onNote: vi.fn(),
            }}
            forWaitlist={false}
        />,
    );
}

describe("the WhatsApp box on Your details", () => {
    it("is not there without WhatsApp connected", () => {
        details(null);
        expect(
            screen.queryByLabelText("Send me updates on WhatsApp"),
        ).toBeNull();
    });

    it("starts unticked, and a tick is the customer's", () => {
        const onChange = vi.fn();
        details({ on: false, onChange });
        const box = screen.getByLabelText<HTMLInputElement>(
            "Send me updates on WhatsApp",
        );
        expect(box.checked).toBe(false);
        fireEvent.click(box);
        expect(onChange).toHaveBeenCalledWith(true);
    });
});
