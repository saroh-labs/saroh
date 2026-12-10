import { describe, expect, it } from "vitest";

import { contractMaxLength, isLongText, isLongTextField } from "./long-text";

/** DEC-295: long block text gets a text box that grows, by one rule. */
describe("isLongText", () => {
    it("reads max lengths from the contract, through lists", () => {
        expect(contractMaxLength("faq", "heading")).toBe(160);
        expect(contractMaxLength("faq", "items.answer")).toBe(2000);
        expect(contractMaxLength("faq", "items")).toBeUndefined();
        expect(contractMaxLength("faq", "nope")).toBeUndefined();
    });

    it("keeps headings, names, labels, links and prices on one line", () => {
        expect(isLongText("faq", "heading")).toBe(false);
        expect(isLongText("features", "items.title")).toBe(false);
        expect(isLongText("person", "name")).toBe(false);
        expect(isLongText("cta", "label")).toBe(false);
        expect(isLongText("contact", "email")).toBe(false);
        expect(isLongText("hero", "secondaryCta.href")).toBe(false);
        expect(isLongText("gallery", "images.fromPrice")).toBe(false);
    });

    it("gives descriptions, lines, notes and intros a text box", () => {
        expect(isLongText("enquiry", "successMessage")).toBe(true);
        expect(isLongText("enquiry", "replyLine")).toBe(true);
        expect(isLongText("plans", "leadNote")).toBe(true);
        expect(isLongText("projects", "intro")).toBe(true);
        expect(isLongText("hero", "subheading")).toBe(true);
    });

    it("falls back to length: over 80 characters is long", () => {
        expect(isLongTextField("includes", 200)).toBe(true);
        expect(isLongTextField("includes", 80)).toBe(false);
        expect(isLongTextField("includes")).toBe(false);
        expect(isLongText("servicesList", "includes")).toBe(true);
        expect(isLongText("faq", "items.question")).toBe(true);
    });
});
