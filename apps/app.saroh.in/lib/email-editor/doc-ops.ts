import type {
    EmailBlock,
    EmailDocument,
    EmailLook,
    Run,
} from "@saroh/email-blocks";
import { parseBusinessDocument } from "@saroh/email-blocks";

/**
 * The email editor's document operations (ADR-012, U12), pure so they are
 * tested on their own: add, move and remove blocks (a locked block is never
 * removed), words as runs to and from Tiptap's JSON, and what Publish counts.
 */

/** The blocks Add block offers (EME3); the invoice's facts and its button come with the email. */
export const ADDABLE = [
    "text",
    "image",
    "button",
    "divider",
    "space",
    "socials",
    "note",
] as const;
export type AddableType = (typeof ADDABLE)[number];

export const ADDABLE_WORDS: Record<
    AddableType,
    { label: string; hint: string }
> = {
    text: {
        label: "Text",
        hint: "Words, with details like the customer's name",
    },
    image: { label: "Image", hint: "A photo or banner, 600 wide" },
    button: { label: "Button", hint: "A link to your website or a page" },
    divider: { label: "Divider", hint: "A thin line" },
    space: { label: "Space", hint: "Room between blocks" },
    socials: {
        label: "Social links",
        hint: "From your Business details' links",
    },
    note: { label: "Note box", hint: "A tinted box for a tip or a change" },
};

/** An id no block of `doc` has: `text-2`. */
export function freshId(doc: EmailDocument, type: string): string {
    const taken = new Set(doc.blocks.map((b) => b.id));
    for (let n = 1; ; n++) {
        const id = `${type}-${n}`;
        if (!taken.has(id)) return id;
    }
}

export function newBlock(type: AddableType, id: string): EmailBlock {
    switch (type) {
        case "text":
            return { type, id, paragraphs: [[{ text: "New text" }]] };
        case "note":
            return {
                type,
                id,
                paragraphs: [[{ text: "A note for your customer" }]],
            };
        case "image":
            return { type, id, url: "", alt: "" };
        case "button":
            return { type, id, label: "Visit us", href: { url: "" } };
        case "space":
            return { type, id, size: "medium" };
        case "divider":
        case "socials":
            return { type, id };
    }
}

/** A new block at `at` (the end when left out): the document and where it went. */
export function addBlock(
    doc: EmailDocument,
    type: AddableType,
    at = doc.blocks.length,
): { doc: EmailDocument; id: string } {
    const id = freshId(doc, type);
    const blocks = [...doc.blocks];
    blocks.splice(
        Math.max(0, Math.min(at, blocks.length)),
        0,
        newBlock(type, id),
    );
    return { doc: { ...doc, blocks }, id };
}

export function moveBlock(
    doc: EmailDocument,
    from: number,
    to: number,
): EmailDocument {
    const n = doc.blocks.length;
    if (from < 0 || from >= n || to < 0 || to >= n || from === to) return doc;
    const blocks = [...doc.blocks];
    const [moved] = blocks.splice(from, 1);
    blocks.splice(to, 0, moved);
    return { ...doc, blocks };
}

export function isLocked(block: EmailBlock): boolean {
    return "locked" in block && block.locked === true;
}

/** Without the block, unless it is locked: a locked block is never removed. */
export function removeBlock(doc: EmailDocument, id: string): EmailDocument {
    const block = doc.blocks.find((b) => b.id === id);
    if (!block || isLocked(block)) return doc;
    return { ...doc, blocks: doc.blocks.filter((b) => b.id !== id) };
}

export function replaceBlock(
    doc: EmailDocument,
    id: string,
    next: EmailBlock,
): EmailDocument {
    return {
        ...doc,
        blocks: doc.blocks.map((b) => (b.id === id ? next : b)),
    };
}

const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);

/**
 * Publish's number: the parts of `draft` that differ from `base` (what is
 * published, else Saroh's words). Each block changed, added or removed is
 * one, the subject and the preview line one each, a new order one.
 */
export function changeCount(
    draft: EmailDocument | null,
    base: EmailDocument | null,
): number {
    if (!draft || !base) return 0;
    let n = 0;
    if (!same(draft.subject, base.subject)) n++;
    if (!same(draft.preview ?? [], base.preview ?? [])) n++;
    const before = new Map(base.blocks.map((b) => [b.id, b]));
    const after = new Set(draft.blocks.map((b) => b.id));
    for (const b of draft.blocks) {
        const was = before.get(b.id);
        if (!was || !same(was, b)) n++;
    }
    for (const b of base.blocks) if (!after.has(b.id)) n++;
    const order = (d: EmailDocument, keep: (id: string) => boolean) =>
        d.blocks.map((b) => b.id).filter(keep);
    if (
        !same(
            order(draft, (id) => before.has(id)),
            order(base, (id) => after.has(id)),
        )
    ) {
        n++;
    }
    return n;
}

/** The Look's fields that differ from `base`, the footer's each on its own. */
export function lookChangeCount(look: EmailLook, base: EmailLook): number {
    let n = 0;
    for (const k of Object.keys(look) as (keyof EmailLook)[]) {
        if (k === "footer") continue;
        if (look[k] !== base[k]) n++;
    }
    for (const k of Object.keys(look.footer) as (keyof EmailLook["footer"])[]) {
        if (look.footer[k] !== base.footer[k]) n++;
    }
    return n;
}

/** The document a business may save, or null with why it can't be (too long, say). */
export function checkDocument(doc: EmailDocument): string | null {
    try {
        parseBusinessDocument(doc);
        return null;
    } catch {
        return "This email can't be saved as it is: a part of it is too long.";
    }
}

/** Runs as plain words, each detail as `fill(key)`. */
export function runsPlain(
    runs: readonly Run[],
    fill: (key: string) => string,
): string {
    return runs.map((r) => ("detail" in r ? fill(r.detail) : r.text)).join("");
}

/** The rail's name for a block: "Text · Hi Meera…", "Invoice details". */
export function blockName(
    block: EmailBlock,
    fill: (key: string) => string,
): string {
    const snip = (s: string) => {
        const t = s.replace(/\s+/g, " ").trim();
        return t.length > 14 ? `${t.slice(0, 13).trimEnd()}…` : t;
    };
    const lead = (s: string, words: string) =>
        snip(words) ? `${s} · ${snip(words)}` : s;
    switch (block.type) {
        case "heading":
            return lead("Heading", runsPlain(block.runs, fill));
        case "text":
            return lead(
                "Text",
                block.paragraphs.map((p) => runsPlain(p, fill)).join(" "),
            );
        case "note":
            return lead(
                "Note box",
                block.paragraphs.map((p) => runsPlain(p, fill)).join(" "),
            );
        case "button":
            return lead("Button", block.label);
        case "facts":
            return block.total ? "Invoice details" : "Details";
        case "code":
            return "Code";
        case "divider":
            return "Divider";
        case "space":
            return "Space";
        case "image":
            return "Image";
        case "socials":
            return "Social links";
        case "trusted":
            return "Saroh's words";
    }
}

// ---- Words <-> Tiptap ---------------------------------------------------

/** The part of Tiptap's JSON these words use. */
export interface TipNode {
    type: string;
    text?: string;
    attrs?: Record<string, unknown>;
    marks?: { type: string; attrs?: Record<string, unknown> }[];
    content?: TipNode[];
}

function runNodes(run: Run): TipNode[] {
    if ("detail" in run)
        return [{ type: "detail", attrs: { key: run.detail } }];
    const marks: NonNullable<TipNode["marks"]> = [];
    if (run.bold) marks.push({ type: "bold" });
    if (run.italic) marks.push({ type: "italic" });
    if (run.href) marks.push({ type: "link", attrs: { href: run.href } });
    const out: TipNode[] = [];
    run.text.split("\n").forEach((part, i) => {
        if (i > 0) out.push({ type: "hardBreak" });
        // Tiptap holds no empty text node.
        if (part)
            out.push(
                marks.length
                    ? { type: "text", text: part, marks }
                    : { type: "text", text: part },
            );
    });
    return out;
}

/** Paragraphs of runs as a Tiptap document. */
export function paragraphsToTip(
    paragraphs: readonly (readonly Run[])[],
): TipNode {
    return {
        type: "doc",
        content: paragraphs.map((p) => {
            const content = p.flatMap(runNodes);
            return content.length
                ? { type: "paragraph", content }
                : { type: "paragraph" };
        }),
    };
}

type TextRun = Extract<Run, { text: string }>;

function textRun(node: TipNode): TextRun {
    const run: TextRun = { text: node.text ?? "" };
    for (const m of node.marks ?? []) {
        if (m.type === "bold") run.bold = true;
        if (m.type === "italic") run.italic = true;
        if (
            m.type === "link" &&
            typeof m.attrs?.href === "string" &&
            m.attrs.href
        ) {
            run.href = m.attrs.href;
        }
    }
    return run;
}

const sameMarks = (a: TextRun, b: TextRun) =>
    a.bold === b.bold && a.italic === b.italic && a.href === b.href;

/** One paragraph's runs: neighbouring words with the same marks joined, a line break as "\n". */
function paragraphRuns(p: TipNode): Run[] {
    const runs: Run[] = [];
    const push = (run: TextRun) => {
        const last = runs.at(-1);
        if (last && !("detail" in last) && sameMarks(last, run)) {
            last.text += run.text;
        } else {
            runs.push(run);
        }
    };
    for (const node of p.content ?? []) {
        if (node.type === "detail" && typeof node.attrs?.key === "string") {
            runs.push({ detail: node.attrs.key });
        } else if (node.type === "hardBreak") {
            const last = runs.at(-1);
            push(
                last && !("detail" in last)
                    ? { ...last, text: "\n" }
                    : { text: "\n" },
            );
        } else if (node.type === "text") {
            push(textRun(node));
        }
    }
    return runs;
}

/** A Tiptap document back to paragraphs of runs (at least one). */
export function tipToParagraphs(doc: TipNode): Run[][] {
    const ps = (doc.content ?? [])
        .filter((n) => n.type === "paragraph")
        .map(paragraphRuns);
    return ps.length ? ps : [[]];
}

/** One line of runs (a heading, the subject): paragraphs joined by a space. */
export function tipToLine(doc: TipNode): Run[] {
    const paragraphs = (doc.content ?? []).filter(
        (n) => n.type === "paragraph",
    );
    const runs = paragraphRuns({
        type: "paragraph",
        content: paragraphs.flatMap((p, i) => [
            ...(i > 0 ? [{ type: "text", text: " " }] : []),
            ...(p.content ?? []),
        ]),
    });
    return runs.length ? runs : [{ text: "" }];
}

// ---- Undo -----------------------------------------------------------------

/** Typing this close together is one Undo step. */
export const TYPING_MS = 1000;

export interface History<T> {
    past: T[];
    present: T;
    future: T[];
    /** When the last step was taken, and whether by typing. */
    at: number;
    typing: boolean;
}

export function startHistory<T>(present: T): History<T> {
    return { past: [], present, future: [], at: 0, typing: false };
}

/** A new present; typing right after typing joins the step before. */
export function record<T>(
    h: History<T>,
    next: T,
    now: number,
    typing = false,
): History<T> {
    const join = typing && h.typing && now - h.at < TYPING_MS;
    return {
        past: join ? h.past : [...h.past, h.present].slice(-100),
        present: next,
        future: [],
        at: now,
        typing,
    };
}

export function undo<T>(h: History<T>): History<T> {
    const prev = h.past.at(-1);
    if (prev === undefined) return h;
    return {
        past: h.past.slice(0, -1),
        present: prev,
        future: [h.present, ...h.future],
        at: 0,
        typing: false,
    };
}

export function redo<T>(h: History<T>): History<T> {
    const [next, ...rest] = h.future;
    if (next === undefined) return h;
    return {
        past: [...h.past, h.present],
        present: next,
        future: rest,
        at: 0,
        typing: false,
    };
}
