import type { EmailBlock, EmailDocument, Run } from "./blocks";
import { INK, contrast, readableOnWhite, textOn, tint } from "./colour";
import type { EmailBrand, EmailLook } from "./look";
import { BACKGROUND, FONT_STACK, RADIUS } from "./look";

/**
 * One email frame for every email (ADR-012): 600 wide, tables and inline
 * styles only, so Gmail, Outlook and phone apps draw it the same. Every word
 * is escaped here; a business's text never reaches the HTML as markup.
 */
export interface RenderInput {
    look: EmailLook;
    brand: EmailBrand;
    doc: EmailDocument;
    /** The customer's values, by detail key. Missing details render as nothing. */
    details?: Readonly<Record<string, string | null | undefined>>;
    /** Why the customer got this email, under the footer. */
    reason?: string;
    /**
     * Where the customer stops this kind of email (an https link): drawn as
     * "Stop these emails" after the reason. Only switchable emails have one.
     */
    stopUrl?: string;
}

/** The footer link's words on a switchable email. */
export const STOP_LINK_WORDS = "Stop these emails";

export interface RenderedEmail {
    subject: string;
    html: string;
    text: string;
}

const LINE = "#E4E1D8";
const BODY = "#35322C";
const MUTED = "#6C675A";
/** Saroh's own frame (the EM boards): cream page, warm card line, body ink. */
const SAROH_PAGE = "#F4F1EB";
const SAROH_LINE = "#DAD7CD";
const SAROH_BODY = "#4D4942";
/**
 * A fill-in the send job replaces (`{{secret_link}}`), kept as it is, with
 * at most one query after it (`{{secret_link}}?do=move`: one signed link,
 * one button per page it opens, DEC-314).
 */
const SLOT = /^\{\{[a-z_]{1,40}\}\}(\?[a-z]{1,20}=[a-z]{1,20})?$/;

export function escapeHtml(s: string): string {
    return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/** http(s), mailto or a send-time slot; anything else is dropped. */
export function safeUrl(u: string | null | undefined): string | null {
    if (!u) return null;
    const v = u.trim();
    if (SLOT.test(v)) return v;
    if (/^https?:\/\/[^\s"'<>]+$/i.test(v) || /^mailto:[^\s"'<>]+$/i.test(v))
        return v;
    return null;
}

function httpsOrNull(u: string | undefined): string | null {
    const v = safeUrl(u);
    return v && /^https?:/i.test(v) ? v : null;
}

function detailValue(input: RenderInput, key: string): string {
    // Own keys only: "constructor" or "toString" read through the prototype.
    const details = input.details;
    if (!details || !Object.prototype.hasOwnProperty.call(details, key))
        return "";
    return details[key] ?? "";
}

function runsText(runs: readonly Run[], input: RenderInput): string {
    return runs
        .map((r) => ("detail" in r ? detailValue(input, r.detail) : r.text))
        .join("");
}

function runsHtml(
    runs: readonly Run[],
    input: RenderInput,
    link: string,
): string {
    return runs
        .map((r) => {
            // A detail's own lines (a quoted message, a list) stay lines.
            if ("detail" in r)
                return escapeHtml(detailValue(input, r.detail)).replace(
                    /\n/g,
                    "<br>",
                );
            let h = escapeHtml(r.text).replace(/\n/g, "<br>");
            if (r.bold) h = `<strong>${h}</strong>`;
            if (r.italic) h = `<em>${h}</em>`;
            const href = safeUrl(r.href);
            if (href)
                h = `<a href="${escapeHtml(href)}" style="color:${link};text-decoration:underline">${h}</a>`;
            return h;
        })
        .join("");
}

interface Ctx {
    input: RenderInput;
    font: string;
    link: string;
    radius: number;
}

/** A button whose link detail is empty (no link in this case): drawn as nothing. */
function linkless(
    b: Extract<EmailBlock, { type: "button" }>,
    input: RenderInput,
): boolean {
    return "detail" in b.href && detailValue(input, b.href.detail) === "";
}

function button(b: Extract<EmailBlock, { type: "button" }>, c: Ctx): string {
    if (linkless(b, c.input)) return "";
    const { colour, buttons } = c.input.look;
    const href = safeUrl(
        "detail" in b.href ? detailValue(c.input, b.href.detail) : b.href.url,
    );
    let bg = colour;
    let fg = textOn(colour);
    let border = colour;
    if (buttons === "outline") {
        bg = "#FFFFFF";
        fg = readableOnWhite(colour);
        border = fg;
    } else if (buttons === "soft") {
        bg = tint(colour, 0.85);
        fg = contrast(colour, bg) >= 4.5 ? colour : INK;
        border = bg;
    }
    const style = `display:inline-block;padding:12px 22px;font:600 16px/1.2 ${c.font};color:${fg};text-decoration:none;border-radius:${c.radius}px`;
    const label = escapeHtml(b.label);
    const inner = href
        ? `<a href="${escapeHtml(href)}" style="${style}">${label}</a>`
        : `<span style="${style}">${label}</span>`;
    return (
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px"><tr>` +
        `<td style="background:${bg};border:2px solid ${border};border-radius:${c.radius}px">${inner}</td></tr></table>`
    );
}

function paragraphsHtml(
    ps: readonly (readonly Run[])[],
    c: Ctx,
    size: number,
    colour = BODY,
): string {
    return ps
        .filter((p) => !emptyParagraph(p, c.input))
        .map(
            (p) =>
                `<p style="margin:0 0 16px;font:${size}px/1.6 ${c.font};color:${colour}">${runsHtml(p, c.input, c.link)}</p>`,
        )
        .join("");
}

/** A paragraph of details only, all empty (no due date, no pack): drawn as nothing. */
function emptyParagraph(p: readonly Run[], input: RenderInput): boolean {
    return runsText(p, input).trim() === "";
}

/** Fact rows whose detail is empty are left out, as a missing detail is. */
function factRows(
    b: Extract<EmailBlock, { type: "facts" }>,
    input: RenderInput,
): { label: string; detail: string }[] {
    return b.rows.filter((r) => detailValue(input, r.detail) !== "");
}

function blockHtml(b: EmailBlock, c: Ctx): string {
    switch (b.type) {
        case "heading":
            return `<h1 style="margin:0 0 16px;font:700 24px/1.25 ${c.font};color:${INK}">${runsHtml(b.runs, c.input, c.link)}</h1>`;
        case "text":
            return paragraphsHtml(
                b.paragraphs,
                c,
                b.size === "small" ? 14 : 16,
                b.size === "small" ? MUTED : BODY,
            );
        case "button":
            return button(b, c);
        case "facts": {
            const row = (
                label: string,
                value: string,
                strong: boolean,
                first: boolean,
            ) => {
                const top = first ? "" : `border-top:1px solid ${LINE};`;
                return (
                    `<tr><td style="padding:10px 14px;${top}font:${strong ? 600 : 400} 14px/1.4 ${c.font};color:${strong ? INK : MUTED}">${escapeHtml(label)}</td>` +
                    `<td align="right" style="padding:10px 14px;${top}font:${strong ? 700 : 500} ${strong ? 18 : 14}px/1.4 ${c.font};color:${INK}">${escapeHtml(value)}</td></tr>`
                );
            };
            const rows = factRows(b, c.input)
                .map((r, i) =>
                    row(
                        r.label,
                        detailValue(c.input, r.detail),
                        false,
                        i === 0,
                    ),
                )
                .join("");
            const total = b.total
                ? row(
                      b.total.label,
                      detailValue(c.input, b.total.detail),
                      true,
                      factRows(b, c.input).length === 0,
                  )
                : "";
            return (
                `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border:1px solid ${LINE};border-radius:10px;border-collapse:separate">` +
                `${rows}${total}</table>`
            );
        }
        case "code":
            return `<p style="margin:0 0 20px;padding:16px;background:#F7F6F3;border-radius:10px;text-align:center;font:700 30px/1.2 'SFMono-Regular',Menlo,Consolas,monospace;letter-spacing:.3em;color:${INK}">${escapeHtml(detailValue(c.input, b.detail))}</p>`;
        case "note":
            if (b.paragraphs.every((p) => emptyParagraph(p, c.input)))
                return "";
            return (
                `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px"><tr>` +
                `<td style="background:${tint(c.input.look.colour, 0.92)};border-radius:10px;padding:16px 16px 0">${paragraphsHtml(b.paragraphs, c, 15)}</td></tr></table>`
            );
        case "divider":
            return `<hr style="border:none;border-top:1px solid ${LINE};margin:24px 0">`;
        case "space": {
            const h = { small: 8, medium: 20, large: 36 }[b.size];
            return `<div style="height:${h}px;line-height:${h}px;font-size:1px">&#8202;</div>`;
        }
        case "image": {
            const src = safeUrl(b.url);
            if (!src?.startsWith("https://")) return "";
            const w = b.width ?? 600;
            return `<img src="${escapeHtml(src)}" alt="${escapeHtml(b.alt)}" width="${w}" style="display:block;max-width:100%;height:auto;border:0;margin:0 0 20px;border-radius:${Math.min(c.radius, 12)}px">`;
        }
        case "socials":
            return socialsHtml(c)
                ? `<p style="margin:0 0 16px;font:14px/1.6 ${c.font}">${socialsHtml(c)}</p>`
                : "";
        case "trusted":
            // Saroh's own HTML carries no type: give it the look's font,
            // body colour and link colour, as the other blocks have.
            return `<div style="font:16px/1.6 ${c.font};color:${BODY}">${b.html
                .replace(/<p>/gi, '<p style="margin:0 0 16px">')
                .replace(
                    /<a (?![^>]*\bstyle=)/gi,
                    `<a style="color:${c.link}" `,
                )}</div>`;
    }
}

function socialsHtml(c: Ctx): string {
    return (c.input.brand.socials ?? [])
        .flatMap((s) => {
            const url = safeUrl(s.url);
            return url && /^https:/i.test(url) ? [{ label: s.label, url }] : [];
        })
        .map(
            (s) =>
                `<a href="${escapeHtml(s.url)}" style="color:${c.link}">${escapeHtml(s.label)}</a>`,
        )
        .join(" · ");
}

function blockText(b: EmailBlock, input: RenderInput): string {
    switch (b.type) {
        case "heading":
            return runsText(b.runs, input).toUpperCase();
        case "text":
        case "note":
            return b.paragraphs
                .map((p) => runsText(p, input))
                .filter((t) => t.trim() !== "")
                .join("\n\n");
        case "button": {
            if (linkless(b, input)) return "";
            const href =
                "detail" in b.href
                    ? detailValue(input, b.href.detail)
                    : b.href.url;
            return `${b.label}: ${safeUrl(href) ?? ""}`.trim();
        }
        case "facts":
            return [...factRows(b, input), ...(b.total ? [b.total] : [])]
                .map((r) => `${r.label}: ${detailValue(input, r.detail)}`)
                .join("\n");
        case "code":
            return detailValue(input, b.detail);
        case "divider":
            return "—";
        case "image":
            return b.alt ? `[${b.alt}]` : "";
        case "socials":
            return (input.brand.socials ?? [])
                .map((s) => `${s.label}: ${s.url}`)
                .join("\n");
        case "trusted":
            return (
                stripTags(
                    b.html
                        .replace(/<br\s*\/?>/gi, "\n")
                        .replace(/<\/p>/gi, "\n\n")
                        .replace(
                            /<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/gi,
                            "$2 ($1)",
                        ),
                )
                    .replace(/&lt;/g, "<")
                    .replace(/&gt;/g, ">")
                    .replace(/&quot;/g, '"')
                    .replace(/&#39;/g, "'")
                    // Last, so "&amp;lt;" reads "&lt;", not "<".
                    .replace(/&amp;/g, "&")
                    .trim()
            );
        case "space":
            return "";
    }
}

/** Every tag out, until none is left (a tag split by another can't survive). */
function stripTags(html: string): string {
    let out = html;
    for (let before = ""; before !== out;) {
        before = out;
        out = out.replace(/<[^>]+>/g, "");
    }
    return out;
}

function header(c: Ctx): string {
    const { brand, look } = c.input;
    const name = escapeHtml(brand.name);
    const size = look.logoSize;
    // Only an https logo is drawn; any other (http, a slot) falls back to the
    // initial tile, which then needs the name beside it.
    const logo = safeUrl(brand.logoUrl)?.startsWith("https://")
        ? safeUrl(brand.logoUrl)
        : null;
    if (brand.kind === "saroh") {
        // The EM boards' mark + wordmark, 90.5 x 28, sent inline by the API.
        return brand.logoUrl && /^cid:[\w.-]+$/.test(brand.logoUrl)
            ? `<img src="${escapeHtml(brand.logoUrl)}" alt="Saroh" width="91" height="28" style="display:block;width:91px;height:28px;border:0">`
            : `<span style="font:600 20px/28px ${c.font};color:${INK}">Saroh</span>`;
    }
    const mark = logo
        ? `<img src="${escapeHtml(logo)}" alt="${name}" height="${size}" style="display:block;height:${size}px;width:auto;border:0">`
        : `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="${size}" height="${size}" align="center" style="background:${look.colour};border-radius:${Math.round(size / 4)}px;font:700 ${Math.round(size * 0.45)}px/${size}px ${c.font};color:${textOn(look.colour)}">${escapeHtml(brand.name.trim().charAt(0).toUpperCase())}</td></tr></table>`;
    return (
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="vertical-align:middle">${mark}</td>` +
        (logo
            ? ""
            : `<td style="vertical-align:middle;padding-left:12px;font:600 18px/1.2 ${c.font};color:${INK}">${name}</td>`) +
        `</tr></table>`
    );
}

function footerParts(input: RenderInput): { signOff: string; lines: string[] } {
    const { look, brand } = input;
    const lines: string[] = [];
    if (look.footer.showAddress && brand.address) lines.push(brand.address);
    return { signOff: look.footer.signOff || brand.name, lines };
}

/** Saroh's footer (EM boards): why it came, then "Saroh · Help · Privacy", then the address. */
function sarohFooter(c: Ctx): string {
    const { brand, reason } = c.input;
    const p = (html: string) =>
        `<p style="margin:0 0 8px;font:12.5px/19px ${c.font};color:${MUTED}">${html}</p>`;
    const links = (brand.links ?? []).flatMap((l) => {
        const url = httpsOrNull(l.url);
        return url
            ? [
                  `<a href="${escapeHtml(url)}" style="color:${SAROH_BODY}">${escapeHtml(l.label)}</a>`,
              ]
            : [];
    });
    return [
        reason ? p(escapeHtml(reason)) : "",
        p([escapeHtml(brand.name), ...links].join(" · ")),
        brand.address ? p(escapeHtml(brand.address)) : "",
    ].join("");
}

function footer(c: Ctx): string {
    if (c.input.brand.kind === "saroh") return sarohFooter(c);
    const { look, brand } = c.input;
    const { signOff, lines } = footerParts(c.input);
    const links: string[] = [];
    const site = safeUrl(brand.website);
    if (look.footer.showWebsite && site && /^https?:/i.test(site)) {
        links.push(
            `<a href="${escapeHtml(site)}" style="color:${MUTED}">${escapeHtml(site.replace(/^https?:\/\//i, "").replace(/\/$/, ""))}</a>`,
        );
    }
    if (look.footer.showSocials) {
        const s = socialsHtml({ ...c, link: MUTED });
        if (s) links.push(s);
    }
    const parts = [
        escapeHtml(signOff),
        ...lines.map(escapeHtml),
        links.join(" · "),
    ].filter(Boolean);
    const stop = httpsOrNull(c.input.stopUrl);
    const why = [
        c.input.reason ? escapeHtml(c.input.reason) : "",
        stop
            ? `<a href="${escapeHtml(stop)}" style="color:${MUTED}">${STOP_LINK_WORDS}</a>`
            : "",
    ].filter(Boolean);
    const reason = why.length
        ? `<p style="margin:12px 0 0;font:12px/1.5 ${c.font};color:${MUTED}">${why.join(" ")}</p>`
        : "";
    return `<p style="margin:0;font:13px/1.7 ${c.font};color:${MUTED}">${parts.join("<br>")}</p>${reason}`;
}

function ctxOf(input: RenderInput): Ctx {
    const { look } = input;
    return {
        input,
        font: FONT_STACK[look.font],
        link: readableOnWhite(look.colour),
        radius: RADIUS[look.corners] === 999 ? 24 : RADIUS[look.corners],
    };
}

function subjectOf(input: RenderInput): string {
    return runsText(input.doc.subject, input)
        .replace(/[\r\n]+/g, " ")
        .trim();
}

function blocksText(input: RenderInput): string {
    return input.doc.blocks
        .map((b) => blockText(b, input))
        .filter(Boolean)
        .join("\n\n");
}

/**
 * The blocks alone, no frame: the body a business's edited email stores on
 * its Message, which the send job then frames like any other body. Slots
 * (`{{secret_link}}`) in detail values pass through untouched.
 */
export function renderBlocks(input: RenderInput): RenderedEmail {
    const c = ctxOf(input);
    return {
        subject: subjectOf(input),
        html: input.doc.blocks.map((b) => blockHtml(b, c)).join("\n"),
        text: blocksText(input)
            .replace(/\n{3,}/g, "\n\n")
            .trim(),
    };
}

export function renderEmail(input: RenderInput): RenderedEmail {
    const { look, doc } = input;
    const c = ctxOf(input);
    const saroh = input.brand.kind === "saroh";
    const bg = saroh
        ? SAROH_PAGE
        : look.background === "tint"
          ? tint(look.colour, 0.94)
          : BACKGROUND[look.background];
    const cardLine = saroh ? SAROH_LINE : LINE;
    const cardPad = saroh ? "40px 40px 24px" : "32px 28px 16px";
    const subject = subjectOf(input);
    const preview = doc.preview ? runsText(doc.preview, input) : "";
    const body = doc.blocks.map((b) => blockHtml(b, c)).join("\n");

    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${escapeHtml(subject)}</title><style>@media (max-width:480px){.ec{padding:24px 24px 8px!important}}</style></head>
<body style="margin:0;padding:0;background:${bg}">
${preview ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preview)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${bg}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td style="padding:4px 4px 20px">${header(c)}</td></tr>
<tr><td class="ec" style="background:#FFFFFF;border:1px solid ${cardLine};border-radius:12px;padding:${cardPad}">
${body}
</td></tr>
<tr><td style="padding:20px 4px ${saroh ? 24 : 8}px">${footer(c)}</td></tr>
</table></td></tr></table>
</body></html>`;

    const { signOff, lines } = footerParts(input);
    const site = safeUrl(input.brand.website);
    const footerText = saroh
        ? [
              input.brand.name,
              ...(input.brand.links ?? []).flatMap((l) =>
                  httpsOrNull(l.url) ? [`${l.label}: ${l.url}`] : [],
              ),
              ...(input.brand.address ? [input.brand.address] : []),
          ].join("\n")
        : [
              signOff,
              ...lines,
              ...(input.look.footer.showWebsite && site ? [site] : []),
          ].join("\n");
    const text = [
        blocksText(input),
        footerText,
        ...(input.reason ? [input.reason] : []),
        ...(httpsOrNull(input.stopUrl)
            ? [`${STOP_LINK_WORDS}: ${httpsOrNull(input.stopUrl)}`]
            : []),
    ]
        .join("\n\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

    return { subject, html, text };
}
