import { createHash } from "node:crypto";

import { Parser } from "htmlparser2";

import { sanitizeRichHtml } from "../../sites/sanitize";

/**
 * A blog post's body in parts, for Ask AI and the AI apps (DEC-322): the
 * stored HTML cut at its top-level elements, each read as simple Markdown.
 * An edit names the parts it changes; every other part is written back
 * byte for byte, so its photos, links and formatting can't be lost.
 */

const escape = (text: string) =>
    text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

/** The links a text may carry: each address with the `<a …>` tag it is written as. */
export type PostLinks = ReadonlyMap<string, string>;
const NO_LINKS: PostLinks = new Map();

/** A link as the text shows it: `[words](address)`. */
export const LINK = /\[([^[\]]+)\]\(([^()\s]+)\)/g;

/** Stand-ins for link tags while bold and italic are read (private-use characters). */
const MARKS = /[\uE000-\uE002]/g;

/**
 * **bold** and *italic* / _italic_, on text already escaped, and
 * `[words](address)` for an address in `links`; any other stays as typed.
 */
const inline = (text: string, links: PostLinks) => {
    const tags: string[] = [];
    const held = text
        .replace(MARKS, "")
        .replace(LINK, (whole, words: string, href: string) => {
            const tag = links.get(href);
            if (!tag) return whole;
            return `\uE000${tags.push(tag) - 1}\uE001${words}\uE002`;
        });
    return escape(held)
        .replace(/\*\*(\S(?:.*?\S)?)\*\*/g, "<strong>$1</strong>")
        .replace(/(^|[^*\w])[*_](\S(?:.*?\S)?)[*_](?![*\w])/g, "$1<em>$2</em>")
        .replace(/\uE000(\d+)\uE001/g, (_, n: string) => tags[Number(n)])
        .replace(/\uE002/g, "</a>");
};

/**
 * Simple Markdown as the post editor's HTML (the Tiptap editor stores HTML
 * in `Post.content`): blank-line paragraphs, `#`–`###` headings (h2/h3: the
 * title is the page's h1), `-`/`*`/`+` and `1.` lists, `>` quotes, bold and
 * italic, and the `links` given. Every character of text is escaped first,
 * so no markup gets in.
 */
export function markdownToHtml(
    markdown: string,
    links: PostLinks = NO_LINKS,
): string {
    const out: string[] = [];
    let para: string[] = [];
    // A holder, not a `let`: TS doesn't see `flush` empty it.
    const open: { list: { tag: "ul" | "ol"; items: string[] } | null } = {
        list: null,
    };
    const flush = () => {
        if (para.length) out.push(`<p>${inline(para.join(" "), links)}</p>`);
        para = [];
        const list = open.list;
        if (list) {
            const items = list.items.map(
                (i) => `<li><p>${inline(i, links)}</p></li>`,
            );
            out.push(`<${list.tag}>${items.join("")}</${list.tag}>`);
        }
        open.list = null;
    };
    for (const raw of markdown.replace(/\r\n?/g, "\n").split("\n")) {
        const line = raw.trim();
        const heading = /^(#{1,6})\s+(.+)$/.exec(line);
        const item = /^(?:[-*+]|\d+[.)])\s+(.+)$/.exec(line);
        if (!line) {
            flush();
        } else if (heading) {
            flush();
            const level = heading[1].length <= 2 ? 2 : 3;
            const words = heading[2].replace(/\s+#+$/, "");
            out.push(`<h${level}>${inline(words, links)}</h${level}>`);
        } else if (item) {
            const tag = /^\d/.test(line) ? "ol" : "ul";
            if (para.length || open.list?.tag !== tag) flush();
            open.list ??= { tag, items: [] };
            open.list.items.push(item[1]);
        } else if (line.startsWith(">")) {
            flush();
            out.push(
                `<blockquote><p>${inline(line.replace(/^>\s?/, ""), links)}</p></blockquote>`,
            );
        } else if (open.list) {
            // A wrapped list line belongs to the item above it.
            open.list.items[open.list.items.length - 1] += ` ${line}`;
        } else {
            para.push(line);
        }
    }
    flush();
    return out.join("");
}

/**
 * What one read or edit takes on, so a body built to be slow can't hold up
 * the API: a longer part is locked, not read as Markdown; more new words, a
 * longer body or a bigger compare is refused or shown whole.
 */
const PART_MAX = 10_000;
const NEW_TEXT_MAX = 40_000;
const BODY_MAX = 200_000;
const COMPARE_MAX = 250_000;

/** One top-level part of a post's body. */
export interface PostBlock {
    /** From its own HTML, so it stays the same while other parts change. */
    id: string;
    html: string;
    /** As simple Markdown, or a locked part's words. */
    text: string;
    /** What it is, when rewriting it as text would lose something; else null. */
    locked: string | null;
}

/** Every top-level part's HTML; joined, they are the body exactly. */
function slices(html: string): string[] {
    const starts: number[] = [];
    let depth = 0;
    let inText = false;
    const parser: Parser = new Parser({
        onopentag() {
            if (depth++ === 0) starts.push(parser.startIndex);
            inText = false;
        },
        onclosetag() {
            depth--;
            inText = false;
        },
        ontext(text) {
            // Loose words outside any element; blank space joins the part before.
            if (depth > 0 || inText || !text.trim()) return;
            starts.push(parser.startIndex);
            inText = true;
        },
    });
    parser.end(html);
    // The first part takes whatever is before it.
    return starts.map((at, i) =>
        html.slice(i === 0 ? 0 : at, starts[i + 1] ?? html.length),
    );
}

const MARK: Record<string, string> = { strong: "**", em: "_" };

/** A part as Markdown and as bare words, with what is in it. */
function readBlock(html: string) {
    let markdown = "";
    let words = "";
    const tags = new Set<string>();
    const attrs = new Set<string>();
    const lists: { ordered: boolean; n: number }[] = [];
    const hrefs: string[] = [];
    let alt = "";
    const parser = new Parser(
        {
            onopentag(name, attribs) {
                tags.add(name);
                for (const key of Object.keys(attribs)) attrs.add(key);
                if (name === "h2") markdown += "## ";
                else if (name === "h3") markdown += "### ";
                else if (name === "blockquote") markdown += "> ";
                else if (name === "ul" || name === "ol") {
                    lists.push({ ordered: name === "ol", n: 0 });
                } else if (name === "li") {
                    const list = lists[lists.length - 1] ?? {
                        ordered: false,
                        n: 0,
                    };
                    if (list.n++) markdown += "\n";
                    markdown += list.ordered ? `${list.n}. ` : "- ";
                } else if (name === "a") {
                    hrefs.push(attribs.href || "");
                    markdown += "[";
                } else if (name === "img") alt ||= attribs.alt || "";
                markdown += MARK[name] ?? "";
            },
            ontext(text) {
                markdown += text;
                words += text;
            },
            onclosetag(name) {
                markdown += MARK[name] ?? "";
                if (name === "a") markdown += `](${hrefs.pop() ?? ""})`;
                else if (name === "ul" || name === "ol") lists.pop();
                if (/^(p|h\d|li|td|th|dt|dd|br)$/.test(name)) words += " ";
            },
        },
        { decodeEntities: true },
    );
    parser.end(html);
    return {
        markdown: markdown.trim(),
        words: words.replace(/\s+/g, " ").trim(),
        alt,
        tags,
        attrs,
    };
}

/** What a part that can't be rewritten as text is, in a word or two. */
function kindOf(tags: Set<string>, attrs: Set<string>): string {
    if (attrs.has("data-embed")) return "card";
    if (attrs.has("data-gallery")) return "gallery";
    if (attrs.has("data-contents")) return "contents list";
    if (attrs.has("data-box")) return "highlight box";
    if (attrs.has("data-button")) return "button";
    if (tags.has("img")) return "photo";
    if (tags.has("table")) return "table";
    if (tags.has("hr")) return "line";
    return "formatted text";
}

/** The links in a body, each address with its tag as stored (made safe). */
export function linksIn(html: string): PostLinks {
    const safe = sanitizeRichHtml(html);
    const links = new Map<string, string>();
    const parser: Parser = new Parser({
        onopentag(name, { href }) {
            if (name !== "a" || !href || links.has(href)) return;
            links.set(href, safe.slice(parser.startIndex, parser.endIndex + 1));
        },
    });
    parser.end(safe);
    return links;
}

/** A body's parts, in order. */
export function postBlocks(html: string): PostBlock[] {
    const links = linksIn(html);
    const seen = new Map<string, number>();
    return slices(html).map((part) => {
        const hash = createHash("sha256")
            .update(part)
            .digest("hex")
            .slice(0, 8);
        // The same part twice (two blank lines): told apart by count.
        const n = (seen.get(hash) ?? 0) + 1;
        seen.set(hash, n);
        const read = readBlock(part);
        // Safe to rewrite only when its text makes exactly this part again.
        const same =
            part.length <= PART_MAX &&
            sanitizeRichHtml(markdownToHtml(read.markdown, links)) ===
                sanitizeRichHtml(part).trim();
        return {
            id: n === 1 ? hash : `${hash}-${n}`,
            html: part,
            text: same ? read.markdown : read.words || read.alt,
            locked: same ? null : kindOf(read.tags, read.attrs),
        };
    });
}

/** A blank line the editor keeps: nothing to read or change. */
export const isBlank = (b: PostBlock) =>
    b.locked === "formatted text" && b.text === "";

/** The addresses these parts link to. */
const addresses = (list: PostBlock[]) =>
    list
        .flatMap((b) => Array.from(b.text.matchAll(LINK), (m) => m[2]))
        .join(" ");

/**
 * A part as a person reads it on a card: no Markdown marks, "[photo: its
 * words]"; links as "[words](address)" only when asked for.
 */
export function shownBlock(b: PostBlock, withLinks = false): string {
    if (b.locked && b.locked !== "formatted text") {
        return `[${b.locked}${b.text ? `: ${b.text}` : ""}]`;
    }
    if (b.locked) return b.text;
    return b.text
        .replace(LINK, withLinks ? "$&" : "$1")
        .replace(/^(#{2,3}|>) /, "")
        .replace(/\*\*(\S(?:.*?\S)?)\*\*/g, "$1")
        .replace(/(^|[^*\w])[*_](\S(?:.*?\S)?)[*_](?![*\w])/gm, "$1$2");
}

export type PostChange =
    | { op: "replace"; block_id: string; text: string }
    | { op: "add"; after?: string; text: string }
    | { op: "remove"; block_id: string };

/** Why an edit doesn't fit this body: what is wrong, then what to do. */
export class PostChangeError extends Error {
    constructor(
        message: string,
        readonly next: string,
    ) {
        super(message);
    }
}

/** The body with these changes made and every other part untouched. */
export function applyPostChanges(
    html: string,
    changes: readonly PostChange[],
): string {
    const given = changes.reduce(
        (n, c) => n + (c.op === "remove" ? 0 : c.text.length),
        0,
    );
    if (given > NEW_TEXT_MAX) {
        throw new PostChangeError(
            "That is too much new text for one change.",
            "Change fewer parts at a time.",
        );
    }
    const blocks = postBlocks(html);
    const links = linksIn(html);
    const at = (id: string) => {
        const i = blocks.findIndex((b) => b.id === id);
        if (i >= 0) return i;
        throw new PostChangeError(
            `There is no part ${id} in this post now.`,
            "Call get_post again and use its block_id values.",
        );
    };
    const made = (text: string) => {
        for (const [, , href] of text.matchAll(LINK)) {
            if (links.has(href)) continue;
            throw new PostChangeError(
                "That link isn't in this post, and new links can't be added here.",
                "Leave the link out; the person can add it in the post editor.",
            );
        }
        const part = sanitizeRichHtml(markdownToHtml(text, links));
        if (part) return part;
        throw new PostChangeError(
            "That text is empty.",
            "Give the new words, or use a remove change.",
        );
    };
    const out = blocks.map((b) => b.html);
    const added = new Map<number, string>();
    const touched = new Set<number>();
    for (const c of changes) {
        if (c.op === "add") {
            // No `after`: before everything else.
            const i = c.after === undefined ? -1 : at(c.after);
            added.set(i, (added.get(i) ?? "") + made(c.text));
            continue;
        }
        const i = at(c.block_id);
        if (touched.has(i)) {
            throw new PostChangeError(
                `Part ${c.block_id} is changed twice.`,
                "Give one change for each part.",
            );
        }
        touched.add(i);
        if (c.op === "remove") {
            out[i] = "";
            continue;
        }
        const locked = blocks[i].locked;
        if (locked) {
            throw new PostChangeError(
                `Part ${c.block_id} is a ${locked}, so it can't be rewritten as text.`,
                "Leave it as it is; the person can change it in the post editor.",
            );
        }
        out[i] = made(c.text);
    }
    const body = [
        added.get(-1) ?? "",
        ...out.map((part, i) => part + (added.get(i) ?? "")),
    ].join("");
    if (body.length > BODY_MAX && body.length > html.length) {
        throw new PostChangeError(
            "That would make the post too long.",
            "Shorten it, or start another post.",
        );
    }
    return body;
}

/** The runs of parts that differ, each as the words before and after. */
export function changedParts(
    before: string,
    after: string,
): { old: string | null; new: string | null }[] {
    const was = postBlocks(before);
    const now = postBlocks(after);
    // Only what is between the first and the last difference is compared.
    let from = 0;
    while (from < was.length && was[from].html === now[from]?.html) from++;
    let tail = 0;
    while (
        tail < Math.min(was.length, now.length) - from &&
        was[was.length - 1 - tail].html === now[now.length - 1 - tail].html
    ) {
        tail++;
    }
    const a = was.slice(from, was.length - tail);
    const b = now.slice(from, now.length - tail);
    const whole = a.length * b.length > COMPARE_MAX;
    const lcs = whole
        ? []
        : Array.from({ length: a.length + 1 }, () =>
              new Array<number>(b.length + 1).fill(0),
          );
    for (let i = whole ? -1 : a.length - 1; i >= 0; i--) {
        for (let j = b.length - 1; j >= 0; j--) {
            lcs[i][j] =
                a[i].html === b[j].html
                    ? 1 + lcs[i + 1][j + 1]
                    : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
        }
    }
    const runs: { old: string | null; new: string | null }[] = [];
    let gone: PostBlock[] = [];
    let come: PostBlock[] = [];
    const words = (list: PostBlock[], of: (b: PostBlock) => string) =>
        list.map(of).filter(Boolean).join("\n\n") || null;
    const close = () => {
        if (gone.length || come.length) {
            const run = (of: (b: PostBlock) => string) => ({
                old: words(gone, of),
                new: words(come, of),
            });
            // A link gained, lost or moved to another address is said.
            const moved = addresses(gone) !== addresses(come);
            const read = run((b) => shownBlock(b, moved));
            // Same words, so bold, a heading or a link changed: show the marks.
            runs.push(read.old === read.new ? run((b) => b.text) : read);
        }
        gone = [];
        come = [];
    };
    for (let i = 0, j = 0; i < a.length || j < b.length;) {
        if (!whole && i < a.length && j < b.length && a[i].html === b[j].html) {
            close();
            i++;
            j++;
        } else if (
            j >= b.length ||
            (i < a.length && (whole || lcs[i + 1][j] >= lcs[i][j + 1]))
        ) {
            gone.push(a[i++]);
        } else {
            come.push(b[j++]);
        }
    }
    close();
    return runs;
}
