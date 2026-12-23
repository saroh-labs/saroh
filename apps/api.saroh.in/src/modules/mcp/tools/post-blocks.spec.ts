/** A post's body in parts: read as text, changed one part at a time (DEC-322). */
import {
    applyPostChanges,
    changedParts,
    postBlocks,
    PostChangeError,
} from "./post-blocks";

const PHOTO = '<img src="https://m.test/a.webp" alt="A bun">';
const LINKED =
    '<p>Book <a target="_blank" rel="noopener noreferrer" href="https://x.test/a_b_c">a <strong>trial</strong></a> now &amp; "soon".</p>';
const BODY = [
    "<h2>Why us</h2>",
    "<p>We bake <strong>daily</strong>, <em>slowly</em>.</p>",
    PHOTO,
    LINKED,
    "<p></p>",
    '<p style="text-align: center">Centred</p>',
    "<ul><li><p>Rye</p></li><li><p>Wheat</p></li></ul>",
    '<div data-embed="service" data-id="s1"></div>',
    "<blockquote><p>So good.</p></blockquote>",
].join("");
const idOf = (html: string, words: string) => {
    const found = postBlocks(html).find((b) => b.text.includes(words));
    if (!found) throw new Error(`no part says ${words}`);
    return found.id;
};

describe("postBlocks", () => {
    it("cuts the body at its parts and loses nothing", () => {
        const blocks = postBlocks(BODY);
        expect(blocks.map((b) => b.html).join("")).toBe(BODY);
        expect(blocks.map((b) => [b.locked, b.text])).toEqual([
            [null, "## Why us"],
            [null, "We bake **daily**, _slowly_."],
            ["photo", "A bun"],
            [null, 'Book [a **trial**](https://x.test/a_b_c) now & "soon".'],
            ["formatted text", ""],
            ["formatted text", "Centred"],
            [null, "- Rye\n- Wheat"],
            ["card", ""],
            [null, "> So good."],
        ]);
    });

    it("locks anything its text couldn't make again", () => {
        for (const html of [
            "<p>a<br>b</p>",
            "<p><u>under</u></p>",
            "<ul><li><p>a</p><ul><li><p>b</p></li></ul></li></ul>",
            "<table><tbody><tr><td><p>1</p></td></tr></tbody></table>",
            "<p>typed **stars**</p>",
            "<p>- typed dash</p>",
        ]) {
            expect(postBlocks(html).map((b) => b.locked)).not.toContain(null);
        }
    });

    it("gives the same part twice two ids, and loose text a part", () => {
        const ids = postBlocks("<p>a</p><p>a</p>").map((b) => b.id);
        expect(new Set(ids).size).toBe(2);
        expect(
            postBlocks("loose &amp; words <p>a</p>\n")
                .map((b) => b.html)
                .join("|"),
        ).toBe("loose &amp; words |<p>a</p>\n");
        expect(postBlocks("")).toEqual([]);
    });
});

describe("applyPostChanges", () => {
    it("changes only the parts named; the rest is byte for byte", () => {
        const next = applyPostChanges(BODY, [
            {
                op: "replace",
                block_id: idOf(BODY, "We bake"),
                text: "We bake every morning.",
            },
            { op: "add", after: idOf(BODY, "Rye"), text: "## Prices\n\nAsk." },
            { op: "add", text: "Hello." },
            { op: "remove", block_id: idOf(BODY, "So good") },
        ]);
        expect(next).toBe(
            "<p>Hello.</p>" +
                BODY.replace(
                    "<p>We bake <strong>daily</strong>, <em>slowly</em>.</p>",
                    "<p>We bake every morning.</p>",
                )
                    .replace(
                        "</li></ul>",
                        "</li></ul><h2>Prices</h2><p>Ask.</p>",
                    )
                    .replace("<blockquote><p>So good.</p></blockquote>", ""),
        );
    });

    it("keeps a link the post has, as it was, and refuses a new one", () => {
        const block_id = idOf(BODY, "Book");
        expect(
            applyPostChanges(BODY, [
                {
                    op: "replace",
                    block_id,
                    text: "Try [one](https://x.test/a_b_c).",
                },
            ]),
        ).toContain(
            '<p>Try <a target="_blank" rel="noopener noreferrer" href="https://x.test/a_b_c">one</a>.</p>',
        );
        expect(() =>
            applyPostChanges(BODY, [
                { op: "replace", block_id, text: "[Go](https://evil.test)" },
            ]),
        ).toThrow("That link isn't in this post");
    });

    it("lets no markup in", () => {
        expect(
            applyPostChanges("", [
                { op: "add", text: "<script>x</script><img src=x onerror=y>" },
            ]),
        ).toBe(
            "<p>&lt;script&gt;x&lt;/script&gt;&lt;img src=x onerror=y&gt;</p>",
        );
    });

    it("refuses a locked part, one not there now, and one changed twice", () => {
        const photo = idOf(BODY, "A bun");
        const part = idOf(BODY, "Why us");
        const bad = [
            [{ op: "replace", block_id: photo, text: "x" }],
            [{ op: "remove", block_id: "gone" }],
            [
                { op: "remove", block_id: part },
                { op: "replace", block_id: part, text: "x" },
            ],
        ] as const;
        for (const changes of bad) {
            expect(() => applyPostChanges(BODY, changes)).toThrow(
                PostChangeError,
            );
        }
        // A photo can be taken off, and the card says so.
        const without = applyPostChanges(BODY, [
            { op: "remove", block_id: photo },
        ]);
        expect(without).toBe(BODY.replace(PHOTO, ""));
        expect(changedParts(BODY, without)).toEqual([
            { old: "[photo: A bun]", new: null },
        ]);
    });
});

describe("changedParts", () => {
    it("gives each run that differs, and nothing when none does", () => {
        expect(changedParts(BODY, BODY)).toEqual([]);
        expect(
            changedParts(
                "<p>a</p><p>b</p><p>c</p>",
                "<p>a</p><p>B</p><p>B2</p><p>c</p><p>d</p>",
            ),
        ).toEqual([
            { old: "b", new: "B\n\nB2" },
            { old: null, new: "d" },
        ]);
    });

    it("reads as words, with the marks only when they are all that changed", () => {
        expect(
            changedParts(
                LINKED,
                "<h2>Prices</h2><p>We <strong>bake</strong> <em>daily</em>.</p>",
            ),
        ).toEqual([
            {
                // A link that goes is said.
                old: 'Book [a trial](https://x.test/a_b_c) now & "soon".',
                new: "Prices\n\nWe bake daily.",
            },
        ]);
        expect(
            changedParts("<p>We bake</p>", "<p>We <strong>bake</strong></p>"),
        ).toEqual([{ old: "We bake", new: "We **bake**" }]);
    });
});

describe("a body built to be slow", () => {
    it("locks a huge part, and compares thousands of parts without a huge table", () => {
        expect(postBlocks(`<p>${"[".repeat(90_000)}</p>`)[0].locked).toBe(
            "formatted text",
        );
        const many = "<p></p>".repeat(14_000);
        expect(changedParts(many, `${many}<p>New.</p>`)).toEqual([
            { old: null, new: "New." },
        ]);
        const words = (w: string) => `<p>${w}</p>`.repeat(3_000);
        expect(changedParts(words("a"), words("b"))).toHaveLength(1);
    });

    it("refuses more new text than one change may hold", () => {
        const text = "a".repeat(9_000);
        expect(() =>
            applyPostChanges(
                "",
                Array.from({ length: 5 }, () => ({ op: "add" as const, text })),
            ),
        ).toThrow("too much new text");
        expect(() =>
            applyPostChanges(`<p>${"a".repeat(200_000)}</p>`, [
                { op: "add", text: "More." },
            ]),
        ).toThrow("too long");
    });
});
