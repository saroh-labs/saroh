/**
 * The pieces of Saroh's own emails, as the EM boards draw them (canvas 4,
 * page "Branded emails", 16 Dec 2026): heading, paragraphs with bold words,
 * the code box, a details table, the ink button and small print. Inline
 * styles only, so Gmail, Outlook and phone apps keep them. Every word is
 * escaped here; callers pass plain text.
 */

const FONT =
    "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const HEAD_FONT = `'Space Grotesk',${FONT}`;
const MONO =
    "'Geist Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
const INK = "#1D1D1B";
const BODY = "#4D4942";
const MUTED = "#6C675A";
const LINE = "#DAD7CD";
const ROW_LINE = "#ECEAE4";

export function esc(s: string): string {
    return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

const text = esc;

/** A paragraph's words: plain text, `{ b }` for a bold, darker run, `{ a, href }` for a link. */
export type Words = readonly (
    string | { b: string } | { a: string; href: string }
)[];

const runs = (words: Words) =>
    words
        .map((w) =>
            typeof w === "string"
                ? text(w)
                : "b" in w
                  ? `<b style="color:${INK};font-weight:600">${text(w.b)}</b>`
                  : `<a href="${esc(w.href)}" style="color:${INK};text-decoration:underline">${text(w.a)}</a>`,
        )
        .join("");

export function heading(words: string): string {
    return `<h1 style="margin:0 0 16px;font:600 24px/1.3 ${HEAD_FONT};letter-spacing:-.01em;color:${INK}">${text(words)}</h1>`;
}

export function para(...words: Words): string {
    return `<p style="margin:0 0 16px;font:15px/24px ${FONT};color:${BODY}">${runs(words)}</p>`;
}

export function small(...words: Words): string {
    return `<p style="margin:0 0 10px;font:13px/20px ${FONT};color:${MUTED}">${runs(words)}</p>`;
}

/** The code in its box, spaced for reading aloud. */
export function codeBox(code: string): string {
    return (
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px"><tr>` +
        `<td align="center" height="88" style="height:88px;background:#F7F6F3;border:1px solid ${LINE};border-radius:10px;font:600 34px/1 ${MONO};letter-spacing:.3em;padding-left:.3em;color:${INK}">${esc(code)}</td>` +
        `</tr></table>`
    );
}

/** Label / value rows, with an optional total row under a line. */
export function details(
    rows: readonly (readonly [string, string])[],
    total?: readonly [string, string],
): string {
    const row = ([label, value]: readonly [string, string], i: number) => {
        const top = i === 0 ? "" : `border-top:1px solid ${ROW_LINE};`;
        return (
            `<tr><td style="height:40px;padding:0 16px;${top}font:14px/1.4 ${FONT};color:${MUTED}">${esc(label)}</td>` +
            `<td align="right" style="height:40px;padding:0 16px;${top}font:500 14px/1.4 ${FONT};color:${INK}">${esc(value)}</td></tr>`
        );
    };
    const foot = total
        ? `<tr><td style="height:52px;padding:0 16px;border-top:1px solid ${LINE};font:600 14px/1.4 ${FONT};color:${INK}">${esc(total[0])}</td>` +
          `<td align="right" style="height:52px;padding:0 16px;border-top:1px solid ${LINE};font:600 18px/1.4 ${FONT};color:${INK}">${esc(total[1])}</td></tr>`
        : "";
    return (
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 24px;border:1px solid ${LINE};border-radius:10px;border-collapse:separate">` +
        `${rows.map(row).join("")}${foot}</table>`
    );
}

/** The ink button. */
export function button(label: string, href: string): string {
    return (
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px"><tr>` +
        `<td style="background:${INK};border-radius:8px"><a href="${esc(href)}" style="display:inline-block;padding:0 24px;font:600 15px/48px ${FONT};color:#F4F1EB;text-decoration:none;border-radius:8px">${esc(label)}</a></td>` +
        `</tr></table>`
    );
}

/** Under a button: the link itself, for a mail app that loses the button. */
export function pasteLink(href: string): string {
    return `<p style="margin:0 0 10px;font:13px/20px ${FONT};color:${MUTED}">Button not working? Paste this link into your browser:<br><span style="color:${BODY};word-break:break-all">${esc(href)}</span></p>`;
}
