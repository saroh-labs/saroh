import { describe, expect, it } from "vitest";

import { stepBar } from "./look-bar";
import type { LookStep } from "./look-words";
import type { BookingFlowEngine } from "./use-booking-flow";

/** The bar for a ₹500 class at 6:30, paid the given way. */
function bar(view: LookStep, pay: "CREDIT" | "DESK") {
    const credit = pay === "CREDIT";
    const flow = {
        s: { customer: {}, message: null, submitting: false },
        times: { service: { name: "HIIT class", durationMinutes: 45 } },
        words: {
            pay,
            price: "₹500",
            due: credit ? "₹0" : "₹500",
            dueLabel: credit ? "Uses 1 credit" : "At the desk",
            payingNow: "",
        },
        chosenStart: "18:30",
        whenText: "Tue 29 Dec at 6:30 pm",
        lookPay: true,
        waitMode: null,
        block: null,
    } as unknown as BookingFlowEngine;
    return stepBar({
        view,
        flow,
        next: "when",
        nudge: null,
        onNudge: () => undefined,
        go: () => undefined,
        card: { who: null, where: null, gst: null },
    }).bar;
}

describe("a class a membership covers", () => {
    it.each(["when", "details"] as const)(
        "never says a price beside the credit on %s",
        (view) => {
            const b = bar(view, "CREDIT");
            expect(b?.action?.label).toBe("Continue");
            expect(b?.price).toBe("₹0");
            expect(b?.summary).toContain("Uses 1 credit");
            expect(b?.total).toEqual({ label: "Uses 1 credit", amount: "₹0" });
        },
    );

    it("still says the price to someone paying for it", () => {
        expect(bar("when", "DESK")?.action?.label).toBe("Continue · ₹500");
        expect(bar("details", "DESK")?.action?.label).toBe("Continue · ₹500");
    });
});
