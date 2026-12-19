import type { EmailBrand, EmailDocument, EmailLook } from "@saroh/email-blocks";
import { escapeHtml, renderBlocks, renderEmail } from "@saroh/email-blocks";

/** What the canvas can pick in the email: a block by id, or the header or footer. */
export type PreviewPart =
    { kind: "block"; id: string } | { kind: "header" } | { kind: "footer" };

/**
 * The email as the canvas draws it (U12): `renderEmail`'s own HTML, so the
 * preview is the send, with each block wrapped in `data-block` and the
 * header's and footer's cells marked `data-part`, for the editor to find
 * what was clicked. Every word is escaped by the renderer; the wrappers
 * carry only ids the editor made. Drawn in a sandboxed frame with no
 * scripts (`email-canvas.tsx`).
 */
export function previewHtml(input: {
    doc: EmailDocument;
    look: EmailLook;
    brand: EmailBrand;
    details: Readonly<Record<string, string>>;
    /** The part chosen, outlined. */
    selected: PreviewPart | null;
    /** The outline's colour, a CSS colour from the app's `--ring`. */
    ring: string;
    /** Clicking picks a part; a read-only email has nothing to pick. */
    pickable: boolean;
    /** Why they got it, and a switchable email's stop link (`previewFooter`). */
    footer?: { reason?: string; stopUrl?: string };
}): string {
    const { doc, look, brand, details } = input;
    const wrapped: EmailDocument = {
        ...doc,
        blocks: doc.blocks.map((b) => ({
            type: "trusted" as const,
            id: b.id,
            html: `<div data-block="${escapeHtml(b.id)}">${
                renderBlocks({
                    look,
                    brand,
                    details,
                    doc: { ...doc, blocks: [b] },
                }).html
            }</div>`,
        })),
    };
    const html = renderEmail({
        look,
        brand,
        details,
        doc: wrapped,
        ...input.footer,
    })
        .html.replace(
            '<tr><td style="padding:4px 4px 20px">',
            '<tr><td data-part="header" style="padding:4px 4px 20px">',
        )
        .replace(
            '<tr><td style="padding:20px 4px 8px">',
            '<tr><td data-part="footer" style="padding:20px 4px 8px">',
        );
    const sel = input.selected;
    const chosen =
        sel === null
            ? null
            : sel.kind === "block"
              ? `[data-block="${cssString(sel.id)}"]`
              : `[data-part="${sel.kind}"]`;
    const ring = input.ring.replace(/[;{}<>]/g, "");
    const style = input.pickable
        ? `<style>[data-block],[data-part]{cursor:pointer;outline-offset:4px;border-radius:4px}` +
          `[data-block]:hover,[data-part]:hover{outline:1px dashed ${ring}}` +
          (chosen
              ? `${chosen},${chosen}:hover{outline:2px solid ${ring}}`
              : "") +
          `a{pointer-events:none}</style>`
        : `<style>a{pointer-events:none}</style>`;
    return html.replace("</head>", `${style}</head>`);
}

/** An id inside a CSS attribute selector's quotes. */
function cssString(s: string): string {
    return s.replace(/["\\<>]/g, "");
}

/** The part an element in the preview belongs to, if any. */
export function partOf(el: Element | null): PreviewPart | null {
    const hit = el?.closest("[data-block],[data-part]");
    if (!hit) return null;
    const id = hit.getAttribute("data-block");
    if (id !== null) return { kind: "block", id };
    const part = hit.getAttribute("data-part");
    return part === "header" || part === "footer" ? { kind: part } : null;
}
