import type { FrameBarProps } from "./frames/frame-parts";
import type { LookStep } from "./look-words";
import { continueLabel, finalLabel } from "./look-words";
import type { BookingFlowEngine } from "./use-booking-flow";

/**
 * A look's step button and "Your booking" around it (DEC-172, U10; board
 * C, U11): one filled button per view, saying what happens next —
 * "Continue · ₹2,500", "Pay ₹2,500 and book", "Confirm booking". Until a
 * service (on What) or a time (on When) is picked there is no button: the
 * card says what to do, and a phone shows no bar. A step that can't go
 * yet draws it quiet, and pressing it says what is missing instead
 * (`onNudge`); on Your details before the code, pressing it sends the
 * code or asks for it (`pressCode`, given by the frame's owner), and it
 * is live exactly while a press would send one (`codeReady`). Nothing
 * here books but `act.confirm`, Classic's own.
 */
export function stepBar({
    view,
    flow,
    next,
    nudge,
    onNudge,
    go,
    card,
    codeReady = false,
}: {
    view: LookStep | null;
    flow: BookingFlowEngine;
    /** The step after What. */
    next: LookStep | null;
    nudge: string | null;
    onNudge: (text: string) => void;
    go: (step: LookStep | null) => void;
    /** What the card says that the engine doesn't hold. */
    card: {
        /** Who takes it, where there is a choice; null asks nothing. */
        who: string | null;
        /** "Video call", or the address (else the business) for a visit. */
        where: string | null;
        /** The tax in the price, in whole words (`lookGstText`). */
        gst: string | null;
    };
    /** Signed out on Your details: a press would send the code now. */
    codeReady?: boolean;
}): {
    bar: FrameBarProps | null;
    /** The button's press; `pressCode` sends or asks for the code. */
    press: (pressCode: () => void) => void;
} {
    if (!view) return { bar: null, press: () => undefined };
    const { s, times, words, act } = flow;
    const { service } = times;
    const { customer } = s;
    const chosen = flow.chosenStart;

    const press = (pressCode: () => void): void => {
        switch (view) {
            case "what":
                if (!service) return onNudge("Pick what you'd like to book.");
                return go(next);
            case "who":
                return go("when");
            case "when":
                if (!chosen) return onNudge("Pick a time first.");
                return go("details");
            case "details":
                // A test release stops here as Classic does: what the live
                // site would do, and nothing sent (DEC-071, T6).
                if (!customer && flow.testRelease) return void act.confirm();
                if (!customer) {
                    s.setTouched(true);
                    pressCode();
                    return;
                }
                if (flow.block) {
                    s.setTouched(true);
                    return onNudge(flow.block);
                }
                if (flow.lookPay) return go("pay");
                return void act.confirm();
            case "pay":
                return void act.confirm();
        }
    };
    const final = finalLabel({
        pay: words.pay,
        payingNow: words.payingNow,
        waitMode: flow.waitMode,
        onRequest: service?.onRequest === true,
    });
    // A membership's or pack's class costs a credit, not the price: past
    // What, the button and the card never ask a member for money.
    const credit =
        view !== "what" &&
        !words.waiting &&
        !words.free &&
        words.pay === "CREDIT";
    // The price as it stands: on the Continue button and in the card.
    const price =
        words.waiting || credit
            ? ""
            : (words.price ?? (words.free ? words.due : ""));
    const label =
        view === "pay" || (view === "details" && !flow.lookPay)
            ? final
            : continueLabel(price);
    // Nothing to go on with yet: no button, so no bar on a phone, and the
    // card says what to do instead (board C, #11).
    const waitingFor =
        view === "what" && !service
            ? "Pick what you'd like to book to go on."
            : view === "when" && !chosen
              ? "Pick a time to go on."
              : null;
    // Signed out on a test release, the press goes on to its stop (as in
    // `press`), so the button is live there; else it is live once a press
    // sends the code, so a filled form never looks switched off.
    const blocked =
        view === "details"
            ? !customer
                ? !flow.testRelease && !codeReady
                : !!flow.block
            : view === "pay"
              ? !!flow.block
              : false;
    const paying = view === "pay" || view === "details" || credit;
    const rows: [string, string][] = [
        ["What", service?.name ?? "Not picked yet"],
        ["Length", service ? `${service.durationMinutes} minutes` : "—"],
        ...(card.who !== null ? [["Who", card.who] as [string, string]] : []),
        ["When", flow.whenText || "Not picked yet"],
        ...(card.where ? [["Where", card.where] as [string, string]] : []),
        ...((view === "pay" || (view === "details" && !flow.lookPay)) &&
        words.chosenPay
            ? [["Paying", words.chosenPay.label] as [string, string]]
            : []),
    ];
    const totalAmount = paying ? words.due : price;
    const bar: FrameBarProps = {
        rows,
        total:
            service && totalAmount
                ? {
                      label:
                          paying && words.dueLabel ? words.dueLabel : "Total",
                      amount: totalAmount,
                  }
                : null,
        gst: service && totalAmount ? card.gst : null,
        hint: waitingFor,
        // With no button to fail, the step says it under its heading.
        error:
            !waitingFor && s.message?.tone === "error" ? s.message.text : null,
        summary:
            view === "what"
                ? service
                    ? `${service.name} · ${service.durationMinutes} min`
                    : ""
                : paying
                  ? [words.dueLabel, flow.whenText].filter(Boolean).join(" · ")
                  : flow.whenText || (service?.name ?? ""),
        price: paying
            ? words.due
            : (words.price ?? (words.free ? words.due : "")),
        status: s.message?.tone === "error" ? null : nudge,
        action: waitingFor
            ? null
            : {
                  label,
                  onPress: () => undefined,
                  blocked,
                  busy: s.submitting,
              },
    };
    return { bar, press };
}
