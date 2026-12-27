import { readFileSync } from "node:fs";
import { join } from "node:path";

import { CARD_TOOLS } from "./answer-cards";

describe("CARD_TOOLS", () => {
    it("is every read answerCard draws, so each points at the AI apps' card bundle", () => {
        const source = readFileSync(join(__dirname, "answer-cards.ts"), "utf8");
        const cases = new Set(
            [...source.matchAll(/^ {8}case "([a-z_]+)":/gm)].map((m) => m[1]),
        );
        expect([...CARD_TOOLS].sort()).toEqual([...cases].sort());
    });
});
