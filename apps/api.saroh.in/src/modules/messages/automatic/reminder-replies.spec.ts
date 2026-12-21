import { replyOf } from "./reminder-replies";

describe("reminder quick replies", () => {
    it("knows its two buttons, whatever the apostrophe", () => {
        expect(replyOf("I'm coming")).toBe("coming");
        expect(replyOf("I’m coming")).toBe("coming");
        expect(replyOf("Can't make it")).toBe("cant");
        expect(replyOf("hello")).toBeNull();
        expect(replyOf(null)).toBeNull();
    });
});
