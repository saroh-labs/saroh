import { doneWords, withStoredDrafts } from "./conversations.service";

describe("what a conversation did (AF 9)", () => {
    it("says each kind once, counting records", () => {
        expect(doneWords([{ tool: "create_booking", count: 1 }])).toBe(
            "booked 1",
        );
        expect(
            doneWords([
                { tool: "update_orders_status", count: 3, stage: "ready" },
            ]),
        ).toBe("3 marked ready");
        expect(
            doneWords([
                { tool: "create_order", count: 1 },
                { tool: "create_booking", count: 1 },
                { tool: "create_booking", count: 1 },
            ]),
        ).toBe("order created · booked 2");
        expect(doneWords([{ tool: "set_hours", count: 1 }])).toBe("changed");
        expect(doneWords([])).toBeNull();
    });
});

describe("a reload draws each draft as it stands (draft states)", () => {
    it("puts every draft card's stored state in, and leaves the rest", () => {
        const stored = new Map<string, Record<string, unknown>>([
            [
                "d1",
                {
                    draftId: "d1",
                    status: "confirmed",
                    outcome: { words: "Sent 0 reminders by email." },
                },
            ],
            ["d2", { draftId: "d2", status: "failed" }],
        ]);
        const out = withStoredDrafts(
            {
                text: "",
                card: {
                    kind: "draft",
                    data: { draftId: "d1", status: "drafted" },
                },
                cards: [
                    {
                        kind: "draft",
                        data: { draftId: "d2", status: "drafted" },
                    },
                    {
                        kind: "draft",
                        data: { draftId: "gone", status: "drafted" },
                    },
                    { kind: "table", data: { draftId: "d1" } },
                ],
            },
            stored,
        );
        expect(out.card).toEqual({ kind: "draft", data: stored.get("d1") });
        expect(out.cards?.map((c) => c.data.status)).toEqual([
            "failed",
            "drafted",
            undefined,
        ]);
    });
});
