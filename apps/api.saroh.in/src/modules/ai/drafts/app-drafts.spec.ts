/**
 * What an AI app's text says after Confirm (DEC-308 draft states): the
 * stored outcome's own words and values, and whether to confirm again.
 */
import type { AskAiDraftCard, AskAiDraftResult } from "@saroh/api-contract";

import { resultText } from "./app-drafts";

const card = (over: Partial<AskAiDraftCard> = {}): AskAiDraftCard => ({
    draftId: "d1",
    tool: "make_pay_link",
    kind: "booking",
    action: "create",
    status: "confirmed",
    targetId: "bk1",
    targetName: "Rahul",
    fields: [],
    missing: [],
    refusal: null,
    note: null,
    expiresAt: new Date().toISOString(),
    ...over,
});
const result = (
    outcome: AskAiDraftResult["outcome"],
    words: string,
    over: Partial<AskAiDraftCard> = {},
): AskAiDraftResult => ({
    outcome,
    card: card(over),
    words,
    canUndo: false,
    open: null,
});

describe("Confirm's answer as an AI app's text", () => {
    it("gives the write's own words and the values it handed back", () => {
        const text = resultText(
            result("done", "The pay link is ready.", {
                outcome: {
                    words: "The pay link is ready.",
                    sent: null,
                    skipped: null,
                    values: [
                        {
                            label: "Pay link",
                            value: "https://pay.example.com/l/abc",
                            kind: "link",
                        },
                    ],
                    canRetry: false,
                },
            }),
        );
        expect(text).toContain("Pay link: https://pay.example.com/l/abc");
        expect(text).not.toMatch(/^Saved/);
    });

    it("says whether a failed one may be confirmed again", () => {
        const failed = (canRetry: boolean) =>
            resultText(
                result("failed", "It didn't save.", {
                    status: "failed",
                    outcome: {
                        words: "It didn't save.",
                        sent: null,
                        skipped: null,
                        values: [],
                        canRetry,
                    },
                }),
            );
        expect(failed(true)).toMatch(/may be called again/);
        expect(failed(false)).toMatch(/Don't confirm it again/);
        expect(
            resultText(result("saving", "Saroh is saving this now.")),
        ).toMatch(/Don't confirm again/);
    });
});
