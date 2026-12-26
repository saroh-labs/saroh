import { fieldsOf } from "./drafts.service";
import { contentText } from "./site-draft-targets";

describe("a website change's card rows (DEC-308, amended 20 Dec)", () => {
    it("reads every word and value in a section, in order", () => {
        expect(
            contentText({
                heading: "Fresh bread",
                items: [{ q: "Open Sunday?", a: "Yes" }],
                columns: 3,
                empty: " ",
            }),
        ).toBe("Fresh bread · Open Sunday? · Yes · 3");
    });

    it("shows a row going, and its own label", () => {
        const before = {
            name: "Home",
            updatedAt: null,
            fields: { sections: ["Top", "FAQ"], "section.2": "FAQ: a" },
            labels: { sections: "Sections", "section.2": "Section 2" },
        };
        const after = {
            name: "Home",
            updatedAt: null,
            fields: { sections: ["Top"] },
            labels: { sections: "Sections" },
        };
        expect(fieldsOf(before, after)).toEqual([
            {
                field: "sections",
                label: "Sections",
                old: ["Top", "FAQ"],
                new: ["Top"],
            },
            {
                field: "section.2",
                label: "Section 2",
                old: "FAQ: a",
                new: null,
            },
        ]);
    });
});
