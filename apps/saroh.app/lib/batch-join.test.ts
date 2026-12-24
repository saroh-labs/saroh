import { describe, expect, it } from "vitest";

import { batchJoinBody } from "./batch-join";

describe("a batch join from the browser (DEC-315)", () => {
    it("keeps only what a join sends", () => {
        expect(
            batchJoinBody({
                days: [1, 4],
                startsOn: "2026-12-22",
                pay: "MEMBERSHIP",
                creditId: "sub_1",
                extra: "x",
            }),
        ).toEqual({
            days: [1, 4],
            startsOn: "2026-12-22",
            pay: "MEMBERSHIP",
            creditId: "sub_1",
        });
    });

    it("refuses anything else", () => {
        expect(
            batchJoinBody({
                days: [],
                startsOn: "2026-12-22",
                pay: "PACK",
                creditId: "p",
            }),
        ).toBeNull();
        expect(
            batchJoinBody({
                days: [9],
                startsOn: "2026-12-22",
                pay: "PACK",
                creditId: "p",
            }),
        ).toBeNull();
        expect(
            batchJoinBody({
                days: [1],
                startsOn: "soon",
                pay: "PACK",
                creditId: "p",
            }),
        ).toBeNull();
        expect(
            batchJoinBody({
                days: [1],
                startsOn: "2026-12-22",
                pay: "CASH",
                creditId: "p",
            }),
        ).toBeNull();
        expect(batchJoinBody(null)).toBeNull();
    });
});
