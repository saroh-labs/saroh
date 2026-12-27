import { LOOKS } from "@saroh/block-contract";

import { bareOverPhoto } from "../ironworks/styles";

/**
 * Club's own sheet (DEC-317, owner 22 Dec 2026: "match the designs with
 * the built ones"): the board's CSS (`FD-VT-Club-Desk/Phone.dc.html`)
 * ported rule for rule, scoped to the look's sections (`.cl`), as
 * Ironworks' is (`looks/ironworks/styles.ts`).
 *
 * COLOURS ARE THE BUSINESS'S, NEVER FIXED. The board's bone, paper, ink
 * and green are the palette's page ground, surface, text and accent, taken
 * once at the root (`clubRoot`) before any band flips `--site-*`. A section
 * sits on the ground its board draws (the page, the paper, the ink for the
 * batches, the green for the numbers) unless the owner names a band for
 * it, which wins. Each ground carries its own quiet text, rule and mark
 * (`TONE`), so every pair on it reads at 4.5:1.
 *
 * The desk board is 1440 wide and the phone board 390: below 1024px the
 * phone's sizes and stacking apply. Motion is only under
 * `prefers-reduced-motion: no-preference` and never hides content: an
 * entrance moves (no fade, nothing waits for a scroll). A photo's hover
 * label, which repeats its tile's link, slides in from under its frame.
 */

/** Written at the root, where `--site-*` are the palette's own. */
export function clubRoot(at: string): string {
    return `
            ${at} {
                --cl-bg: hsl(var(--site-bg));
                --cl-paper: hsl(var(--site-surface));
                --cl-ink: hsl(var(--site-fg));
                --cl-mut: hsl(var(--site-muted));
                --cl-line: hsl(var(--site-border));
                --cl-green: hsl(var(--site-accent));
                --cl-green-fg: hsl(var(--site-accent-fg));
                --cl-hero: hsl(var(--site-hero-bg));
                --cl-hero-fg: hsl(var(--site-hero-fg));
                --cl-green-l: color-mix(in srgb, var(--cl-green) 86%, var(--cl-green-fg));
                --cl-green-xl: color-mix(in srgb, var(--cl-green) 40%, var(--cl-bg));
            }
            @supports (color: hsl(from red h s l)) {
                ${at} {
                    --cl-green-l: hsl(from var(--cl-green) h s calc(l * 1.38));
                    --cl-green-xl: hsl(from var(--cl-green) h s 72%);
                }
            }`;
}

/** The gym looks' own motion scale: how long a move may take. */
const M = LOOKS.club.motion;

const PHONE = "@media (max-width: 1023.98px)";

/**
 * The house header and footer (menu sheet, account, bag kept) in the
 * board's dress: over the photo with a hairline, not a wash; the name
 * spaced with its line under it; the menu in small spaced capitals; the
 * main button the green one. The footer's name as the header's.
 */
export function clubChrome(at: string): string {
    const h = `${at} [data-site-header]`;
    const f = `${at} [data-site-footer]`;
    const m = `${at} [data-site-menu-panel]`;
    return `${bareOverPhoto(h, "1px solid color-mix(in srgb, var(--cl-hero-fg) 25%, transparent)")}
            ${h} > div {
                max-width: none;
                padding: 16px 14px 16px 20px;
            }
            ${h} [aria-label$=", home"] {
                min-height: 0;
                letter-spacing: 0;
            }
            ${h} [aria-label$=", home"] > span {
                display: flex;
                flex-direction: column;
                gap: 5px;
                overflow: visible;
            }
            ${h} [data-site-wordmark] {
                font: 600 17px/1 var(--site-font-body);
                letter-spacing: 0.34em;
            }
            ${h} [data-site-wordmark-tag] {
                margin-top: 0;
                font: 500 10px/1 var(--site-font-body);
                letter-spacing: 0.3em;
                color: color-mix(in srgb, currentColor 85%, transparent);
            }
            ${h} nav a {
                font-weight: 500 !important;
            }
            ${h} [data-site-header-action][data-site-header-action] {
                height: auto;
                min-height: 48px;
                padding: 0 22px;
                border: 1px solid var(--cl-green);
                border-radius: 0;
                background: var(--cl-green);
                color: var(--cl-green-fg);
                font: 500 13px/1 var(--site-font-body);
                letter-spacing: 0.16em;
                text-transform: uppercase;
            }
            ${h} [data-site-header-action]:hover {
                background: color-mix(in srgb, var(--cl-green) 72%, var(--cl-ink));
                border-color: color-mix(in srgb, var(--cl-green) 72%, var(--cl-ink));
                color: var(--cl-green-fg);
            }
            /* Sign in stays in the row on a phone too, in the menu's capitals. */
            ${h} [data-site-header-account] > button {
                display: inline-flex !important;
                align-items: center;
                height: auto;
                min-height: 44px;
                padding: 0 10px;
                border-radius: 0;
                background: transparent;
                font: 500 12px/1 var(--site-font-body);
                letter-spacing: 0.16em;
                text-transform: uppercase;
            }
            ${h} [data-site-header-account] > button:hover {
                background: transparent;
                text-decoration: underline;
                text-underline-offset: 6px;
            }
            ${h} [data-site-menu-button] {
                width: 44px;
                height: 44px;
                border: 0;
                border-radius: 0;
                background: transparent;
                color: hsl(var(--site-fg));
            }
            @media (min-width: 700px) {
                ${h} > div {
                    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
                    gap: 36px;
                    padding: 30px 72px;
                }
                ${h} [data-site-wordmark] {
                    font-size: 20px;
                }
                ${h} nav {
                    gap: 36px;
                }
                ${h} > div > div:last-child {
                    gap: 24px;
                }
                ${h} [data-site-header-account] > button {
                    padding: 0;
                    letter-spacing: 0.18em;
                }
                ${h} nav a {
                    padding-block: 10px 6px;
                }
            }
            /* The phone menu on the board's ink: the name left and Close
               right, the pages large in the serif on ruled rows, the main
               button the green one at the foot. The place's facts and the
               ways to reach it stay, between them. */
            ${m} {
                ${INK_TOKENS}
                padding: 16px 14px 28px 20px;
                background: hsl(var(--site-band-ink));
                color: hsl(var(--site-band-paper));
                letter-spacing: -0.013em;
            }
            ${m} > div:first-child {
                flex-direction: row-reverse;
                padding: 0;
            }
            ${m} > div:first-child > span {
                display: none;
            }
            ${m} > div:first-child > a {
                font: 600 17px/1 var(--site-font-body);
                letter-spacing: 0.34em;
                text-transform: uppercase;
            }
            ${m} nav {
                margin-top: 36px;
                padding: 0 6px 0 0;
                border-top: 0;
            }
            ${m} nav a {
                min-height: 64px;
                border-color: color-mix(in srgb, hsl(var(--site-band-paper)) 19%, hsl(var(--site-band-ink)));
            }
            ${m} nav a span {
                font: 400 36px/1 var(--site-font-heading);
                letter-spacing: -0.02em;
            }
            ${m} nav ~ div {
                padding-inline: 0 6px;
            }
            ${m} > div:last-child a {
                min-height: 52px;
                border-radius: 0;
                background: var(--cl-green);
                color: var(--cl-green-fg);
                font: 500 13px/1 var(--site-font-body);
                letter-spacing: 0.16em;
                text-transform: uppercase;
            }
            ${f} {
                --cl-foot-soft: color-mix(in srgb, hsl(var(--site-footer-fg)) 92%, hsl(var(--site-footer-bg)));
                --cl-foot-mut: color-mix(in srgb, hsl(var(--site-footer-fg)) 66%, hsl(var(--site-footer-bg)));
                --cl-foot-rule: color-mix(in srgb, hsl(var(--site-footer-fg)) 15%, hsl(var(--site-footer-bg)));
                box-sizing: border-box;
                width: 100%;
                padding: 48px 20px calc(120px + env(safe-area-inset-bottom));
                background: hsl(var(--site-footer-bg));
                color: hsl(var(--site-footer-fg));
                font: 400 15px/1.6 var(--site-font-body);
                letter-spacing: -0.013em;
            }
            ${f} :is(p, ul, address) {
                margin: 0;
                padding: 0;
                list-style: none;
                font-style: normal;
            }
            ${f} .cl-foot-top {
                display: flex;
                flex-direction: column;
                gap: 36px;
            }
            ${f} .cl-foot-name {
                font: 600 22px/1.286 var(--site-font-body);
                letter-spacing: 0.34em;
                text-transform: uppercase;
            }
            ${f} .cl-foot-line {
                margin-top: 12px;
                font: italic 400 24px/1.6 var(--site-font-heading);
                letter-spacing: -0.02em;
                color: var(--cl-foot-soft);
            }
            ${f} .cl-foot-cols {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, auto));
                gap: 28px 24px;
            }
            ${f} .cl-foot-h {
                font: 500 11px/14px var(--site-font-body);
                letter-spacing: 0.2em;
                text-transform: uppercase;
                color: var(--cl-foot-mut);
            }
            ${f} .cl-foot-h + * {
                margin-top: 12px;
                line-height: 1.9;
                color: var(--cl-foot-soft);
            }
            ${f} a, ${f} .cl-foot-end button {
                color: inherit;
                text-decoration: none;
                background-image: linear-gradient(currentColor, currentColor);
                background-size: 0 1px;
                background-position: 0 100%;
                background-repeat: no-repeat;
            }
            ${f} a:hover, ${f} .cl-foot-end button:hover {
                background-size: 100% 1px;
            }
            ${f} :is(a, button):focus-visible {
                outline: 2px solid currentColor;
                outline-offset: 3px;
            }
            ${f} .cl-foot-end {
                display: flex;
                flex-wrap: wrap;
                gap: 4px 20px;
                margin-top: 40px;
                padding-top: 20px;
                border-top: 1px solid var(--cl-foot-rule);
                font-size: 13px;
                color: var(--cl-foot-mut);
            }
            /* A finger gets a 44px target on each of the footer's links. */
            @media (pointer: coarse) {
                ${f} :is(.cl-foot-cols, .cl-foot-end) :is(a, button) {
                    display: inline-flex;
                    align-items: center;
                    min-height: 44px;
                }
            }
            ${f} .cl-foot-owner {
                margin-top: 8px;
                font-size: 13px;
                color: var(--cl-foot-mut);
            }
            @media (min-width: 1024px) {
                ${f} {
                    padding: 80px 72px 48px;
                    font-size: 16px;
                }
                ${f} .cl-foot-top {
                    flex-direction: row;
                    justify-content: space-between;
                    gap: 64px;
                }
                ${f} .cl-foot-name {
                    font-size: 28px;
                }
                ${f} .cl-foot-cols {
                    grid-template-columns: repeat(4, minmax(0, auto));
                    gap: 64px;
                }
                ${f} .cl-foot-end {
                    margin-top: 72px;
                }
            }`;
}

/** A ground's quiet text, rule, mark and fill. */
const TONE = {
    page: `--bgc:var(--cl-bg);--fgc:var(--cl-ink);--mut:var(--cl-mut);--rule:var(--cl-line);--acc:var(--cl-green);--dim:color-mix(in srgb,var(--cl-ink) 48%,var(--cl-bg));--soft:color-mix(in srgb,var(--cl-bg) 97%,var(--cl-ink));--fill:var(--cl-green);--fill-fg:var(--cl-green-fg);--fill-h:color-mix(in srgb,var(--cl-green) 72%,var(--cl-ink));--focus:var(--cl-green-l);`,
    paper: `--bgc:var(--cl-paper);--soft:color-mix(in srgb,var(--cl-paper) 95%,var(--cl-ink));`,
    dark: `--bgc:var(--cl-ink);--fgc:var(--cl-bg);--mut:color-mix(in srgb,var(--cl-bg) 83%,var(--cl-ink));--rule:color-mix(in srgb,var(--cl-bg) 19%,var(--cl-ink));--acc:var(--cl-green-xl);--dim:color-mix(in srgb,var(--cl-bg) 55%,var(--cl-ink));--soft:color-mix(in srgb,var(--cl-bg) 8%,var(--cl-ink));--fill:var(--cl-green-l);--fill-fg:var(--cl-green-fg);--fill-h:var(--cl-green);--focus:var(--cl-bg);`,
    green: `--bgc:var(--cl-green);--fgc:var(--cl-green-fg);--mut:color-mix(in srgb,var(--cl-green-fg) 85%,var(--cl-green));--rule:color-mix(in srgb,var(--cl-green-fg) 30%,transparent);--acc:var(--cl-green-fg);--dim:color-mix(in srgb,var(--cl-green-fg) 70%,var(--cl-green));--soft:color-mix(in srgb,var(--cl-green-fg) 8%,var(--cl-green));--fill:var(--cl-green-fg);--fill-fg:var(--cl-green);--fill-h:var(--cl-bg);--focus:var(--cl-green-fg);`,
};

/** The house blocks' tokens on an ink or a green ground (`site-theme.tsx`). */
const INK_TOKENS = `--site-bg:var(--site-band-ink);--site-surface:var(--site-band-ink);--site-fg:var(--site-band-paper);--site-body:var(--site-band-paper);--site-muted:var(--site-band-paper);--site-border:var(--site-band-paper);--site-accent:var(--site-band-paper);--site-accent-fg:var(--site-band-ink);--site-accent-text:var(--site-band-paper);`;
const GREEN_TOKENS = `--site-bg:var(--site-band-accent);--site-surface:var(--site-band-accent);--site-fg:var(--site-band-accent-fg);--site-body:var(--site-band-accent-fg);--site-muted:var(--site-band-accent-fg);--site-border:var(--site-band-accent-fg);--site-accent:var(--site-band-accent-fg);--site-accent-fg:var(--site-band-accent);--site-accent-text:var(--site-band-accent-fg);`;

const WASH = (n: number) =>
    `color-mix(in srgb,var(--cl-hero) ${n}%,transparent)`;

const RULES = `
.cl{
  ${TONE.page}
  position:relative;box-sizing:border-box;background:var(--bgc);color:var(--fgc);
  font:400 16px/1.6 var(--site-font-body);text-align:left;overflow-x:clip;
  /* The board is set in a narrower face than a site may use (Inter here,
     see fonts.ts): a touch of tracking keeps its lines breaking where the
     board's do. */
  letter-spacing:-.013em;
}
.cl.cl-paper{${TONE.paper}}
.cl.cl-dark,.cl.cl-batches{${TONE.dark}${INK_TOKENS}}
.cl.cl-green{${TONE.green}${GREEN_TOKENS}}
[data-site-band="surface"]>.cl{${TONE.page}${TONE.paper}}
[data-site-band="inverse"]>.cl{${TONE.dark}}
[data-site-band="accent"]>.cl{${TONE.green}}
.cl *,.cl *::before,.cl *::after{box-sizing:border-box}
.cl :is(h1,h2,h3,p,ul,ol,blockquote,figure){margin:0;padding:0}
.cl :is(ul,ol){list-style:none}
.cl :is(h1,h2,h3){color:inherit;font-weight:400;text-wrap:wrap}
.cl a{color:inherit;text-decoration:none}
.cl.cl-s,.cl.cl-pad{padding:136px 72px}
.cl .se{font-family:var(--site-font-heading);font-weight:400;letter-spacing:-.02em}
.cl .cl-h2{font-family:var(--site-font-heading);font-weight:400;font-size:104px;line-height:.95;letter-spacing:-.025em;text-wrap:balance;white-space:pre-line}
.cl .lb{font:500 11px/1.2 var(--site-font-body);letter-spacing:.2em;text-transform:uppercase;color:var(--mut)}
.cl .ix{display:flex;align-items:center;gap:14px;font:500 11px/1.2 var(--site-font-body);letter-spacing:.2em;text-transform:uppercase;color:var(--mut)}
.cl .ix::after{content:"";flex:1;height:1px;background:color-mix(in srgb,currentColor 35%,transparent)}
.cl .mut{color:var(--mut)}
.cl .cl-ph{display:block;width:100%;height:100%;object-fit:cover}
.cl svg{flex:none}
.cl .cl-btn,.cl .cl-btn.cl-bo{white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:12px;min-height:56px;border-radius:0;font:500 13px/1 var(--site-font-body);letter-spacing:.16em;text-transform:uppercase;cursor:pointer;text-decoration:none}
.cl .cl-btn{padding:0 30px;background:var(--fill);color:var(--fill-fg);border:1px solid var(--fill)}
.cl .cl-btn.cl-bo{padding:0 28px;background:transparent;color:var(--fgc);border:1px solid var(--fgc)}
.cl .cl-btn:hover{background:var(--fill-h);border-color:var(--fill-h)}
.cl .cl-btn.cl-bo:hover{background:var(--fgc);color:var(--bgc);border-color:var(--fgc)}
.cl .cl-sm{min-height:46px;padding:0 22px}
.cl .cl-btn.cl-bo.cl-sm{padding:0 16px}
.cl :is(a,button,summary):focus-visible{outline:3px solid var(--focus);outline-offset:3px}
.cl .cl-ul{background-image:linear-gradient(currentColor,currentColor);background-repeat:no-repeat;background-position:0 100%;background-size:0 1.5px}
.cl .cl-ul:hover{background-size:100% 1.5px}
.cl .cl-tile{display:block;position:relative;cursor:pointer;background:none;border:0;padding:0;text-align:left;color:inherit;font:inherit;width:100%}
.cl .cl-zm{display:block;overflow:hidden;position:relative;background:var(--soft)}
.cl .cl-rvl{position:absolute;left:16px;bottom:16px;display:inline-flex;align-items:center;gap:8px;background:var(--cl-paper);color:var(--cl-ink);padding:12px 16px;font:500 12px/1.3 var(--site-font-body);letter-spacing:.16em;text-transform:uppercase}
@media (hover:hover){
.cl .cl-rvl{translate:0 calc(100% + 17px)}
.cl .cl-tile:hover .cl-rvl,.cl .cl-tile:focus-visible .cl-rvl{translate:none}
}
.cl .cl-chips{display:flex;gap:22px}
.cl .cl-chip{min-height:44px;padding:0 4px;background:none;border:0;border-radius:0;font:500 12px/1.3 var(--site-font-body);letter-spacing:.14em;text-transform:uppercase;cursor:pointer;white-space:nowrap;border-bottom:2px solid transparent;color:var(--mut)}
.cl .cl-chip[aria-pressed=true]{border-bottom-color:var(--fgc);color:var(--fgc);background-image:none}
.cl .cl-chips .lb{color:var(--fgc);align-self:center}
.cl .cl-head{display:flex;justify-content:space-between;align-items:flex-end;gap:48px}
.cl .cl-head>p{max-width:400px;color:var(--mut)}
.cl .cl-ix-gap{margin-top:48px}
.cl .cl-note{padding:40px 0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);font-family:var(--site-font-heading);font-size:30px;line-height:1.2}
.cl .cl-sk{background:color-mix(in srgb,var(--fgc) 8%,transparent)}
.cl .cl-arrowlink{display:inline-flex;align-items:center;gap:8px;min-height:44px;font:500 12px/1.3 var(--site-font-body);letter-spacing:.16em;text-transform:uppercase}

/* The phone bar (looks/bar.tsx): the first visit and the next class, Book. */
.cl.cl-bar{${TONE.dark}position:fixed;display:flex;align-items:center;gap:12px;padding:12px 16px calc(20px + env(safe-area-inset-bottom));background:var(--bgc);color:var(--cl-green-fg);border-top:1px solid var(--rule)}
.cl-bar .cl-bar-next{flex:1;min-width:0}
.cl-bar .cl-bar-next .lb{display:block;font:500 11px/14px var(--site-font-body);letter-spacing:.2em;color:var(--mut)}
.cl-bar .cl-bar-next p{font:400 20px/1.1 var(--site-font-heading);letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cl-bar .cl-btn{flex:none;min-height:52px;padding:0 24px;background:var(--cl-green-l);border-color:var(--cl-green-l)}
.cl-bar .cl-btn:only-child{flex:1}
/* 1 Hero */
.cl.cl-hero{height:980px;overflow:hidden;background:var(--cl-hero);color:var(--cl-hero-fg);--fgc:var(--cl-hero-fg);--bgc:var(--cl-hero);--focus:var(--cl-hero-fg)}
.cl-hero .cl-hero-img{position:absolute;inset:0;object-position:center 55%}
.cl-hero .cl-wash{position:absolute;inset:0;background:linear-gradient(to top,${WASH(88)} 0%,${WASH(50)} 40%,${WASH(10)} 68%,${WASH(50)} 100%)}
.cl-hero .cl-hero-body{position:absolute;left:72px;right:72px;bottom:64px;display:flex;flex-direction:column;gap:40px}
.cl-hero .cl-hero-h{font-family:var(--site-font-heading);font-weight:400;font-size:200px;line-height:.86;letter-spacing:-.035em;white-space:pre-line}
.cl-hero .cl-hero-row{display:flex;justify-content:space-between;align-items:flex-end;gap:48px;padding-top:28px;border-top:1px solid color-mix(in srgb,var(--cl-hero-fg) 35%,transparent)}
.cl-hero .cl-hero-row>p{max-width:460px;font-size:18px;line-height:1.55}
.cl-hero .cl-hero-go{display:flex;gap:12px;flex-wrap:wrap}

/* 2 First visit */
.cl-first .cl-first-grid{display:grid;grid-template-columns:minmax(0,8fr) minmax(0,4fr);gap:96px;align-items:end}
.cl-first .ix+.cl-first-grid{margin-top:56px}
.cl-first h2{font-family:var(--site-font-heading);font-size:88px;line-height:1.02;letter-spacing:-.02em}
.cl-first li{display:flex;gap:14px;padding:16px 0;border-top:1px solid var(--rule)}
.cl-first li svg{color:var(--acc)}
.cl-first .cl-first-go{border-top:1px solid var(--rule);padding-top:24px;display:flex;flex-direction:column;gap:12px;align-items:flex-start}
.cl-first .cl-first-go .mut{font-size:13px}

/* 3 Floors */
.cl-floors .cl-head{margin-bottom:72px}
.cl-floors .ix+.cl-head{margin-top:48px}
.cl-floors .cl-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px}
.cl-floors .cl-floor{display:flex;flex-direction:column;gap:18px}
.cl-floors .cl-zm{height:640px}
.cl-floors .cl-floor-bar{display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid var(--fgc);padding-top:14px}
.cl-floors .cl-floor-bar .lb{color:var(--fgc)}
.cl-floors .cl-explore{display:inline-flex;align-items:center;gap:8px;font:500 12px/1.3 var(--site-font-body);letter-spacing:.16em;text-transform:uppercase}
.cl-floors h3{font-size:64px;line-height:.95}
.cl-floors .cl-floor>p{max-width:360px;color:var(--mut)}

/* 4 Timetable */
.cl-tt .cl-tt-head{margin:0 0 28px}
.cl-tt .ix+.cl-tt-head{margin-top:48px}
.cl-tt .cl-tt-intro{margin:-8px 0 28px;max-width:560px;color:var(--mut)}
.cl-tt .cl-show{gap:24px;align-items:center;flex-wrap:wrap;margin-bottom:36px;padding-bottom:6px}
.cl-tt .cl-rowhead,.cl-tt .cl-trow{display:grid;grid-template-columns:150px minmax(0,1fr) 304px 220px 170px;gap:24px}
.cl-tt ul[data-rooms] :is(.cl-rowhead,.cl-trow){grid-template-columns:150px minmax(0,1fr) 170px 110px 220px 170px}
.cl-tt .cl-rm{color:var(--mut)}
.cl-tt .cl-rowhead{padding:0 0 14px}
.cl-tt .cl-trow{align-items:center;padding:24px 16px;margin:0 -16px;border-top:1px solid var(--rule)}
.cl-tt .cl-trow:hover{background:var(--soft)}
.cl-tt .cl-t{font-size:60px;line-height:.9;font-variant-numeric:tabular-nums}
.cl-tt .cl-what{display:flex;flex-direction:column;gap:6px;min-width:0}
.cl-tt h3{font-size:34px;line-height:1}
.cl-tt .cl-len{font-size:14px;color:var(--mut)}
.cl-tt .cl-len>span{display:none}
.cl-tt .cl-inc-wrap:empty{display:none}
.cl-tt .cl-inc{display:inline-flex;align-items:center;gap:6px;font:500 11px/1.3 var(--site-font-body);letter-spacing:.14em;text-transform:uppercase;color:var(--acc)}
.cl-tt .cl-state{display:contents}
.cl-tt .cl-places{font-weight:600;color:var(--acc)}
.cl-tt .cl-full{font-weight:600;color:var(--mut)}
.cl-tt .cl-act{justify-self:end}
.cl-tt .cl-none{padding:40px 0;border-top:1px solid var(--rule)}
.cl-tt .cl-none .se{font-size:30px}
.cl-tt .cl-none .mut{margin-top:6px}
.cl-tt .cl-end{border-top:1px solid var(--rule)}
.cl-tt .cl-week{margin-top:28px}

/* 5 Batches */
.cl-batches .cl-head{margin:0 0 72px}
.cl-batches .ix+.cl-head{margin-top:48px}
.cl-batches .cl-bgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
.cl-batches .cl-bcard{padding:8px 40px;border-left:1px solid var(--rule);display:flex;flex-direction:column;gap:14px;height:100%}
.cl-batches .cl-bdays{font:500 11px/1.3 var(--site-font-body);letter-spacing:.2em;text-transform:uppercase;color:var(--mut)}
.cl-batches .cl-btime{font-size:88px;line-height:.9}
.cl-batches h3{font-size:36px;line-height:1;font-style:italic}
.cl-batches .cl-bmeta{color:var(--mut)}
.cl-batches .cl-bplaces{font-weight:600;color:var(--acc);font-size:14px}
.cl-batches .cl-bgo{display:flex;flex-direction:column;gap:6px;align-items:flex-start;margin-top:8px}
.cl-batches .cl-one{min-height:44px;display:flex;align-items:center;font:500 12px/1.3 var(--site-font-body);letter-spacing:.16em;text-transform:uppercase;color:color-mix(in srgb,var(--fgc) 94%,var(--bgc));background-color:transparent;border:0;border-bottom:1px solid color-mix(in srgb,var(--fgc) 42%,var(--bgc));border-radius:0;padding:0;cursor:pointer}
.cl-batches .cl-bnote{margin:0 0 28px;font-size:15px;color:var(--mut)}

/* 6 Membership and packs */
.cl-plans .cl-head{margin:0 0 72px}
.cl-plans .ix+.cl-head{margin-top:48px}
.cl-plans .cl-bill{margin-top:20px}
.cl-plans .cl-pcards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;align-items:stretch}
.cl-plans .cl-pcard{padding:48px 40px;border-top:1px solid var(--fgc);display:flex;flex-direction:column;gap:22px}
.cl-plans .cl-pcard.cl-hi{background:var(--fill);color:var(--fill-fg);border-top-color:var(--fill);--rule:color-mix(in srgb,var(--fill-fg) 30%,transparent);--acc:var(--fill-fg);--focus:var(--fill-fg)}
.cl-plans .cl-plabel{font:500 11px/1.3 var(--site-font-body);letter-spacing:.2em;text-transform:uppercase;color:var(--mut)}
.cl-plans .cl-hi .cl-plabel{color:color-mix(in srgb,var(--fill-fg) 80%,var(--fill))}
.cl-plans .cl-pcard h3{font-size:52px;line-height:1}
.cl-plans .cl-pline{margin-top:8px;color:color-mix(in srgb,currentColor 85%,transparent)}
.cl-plans .cl-price{font-size:56px;line-height:1}
.cl-plans .cl-price>span{font:400 15px/1.3 var(--site-font-body);letter-spacing:0}
.cl-plans .cl-gst{font-size:14px;margin-top:-12px;color:color-mix(in srgb,currentColor 85%,transparent)}
.cl-plans .cl-ticks li{padding:12px 0;border-top:1px solid var(--rule);display:flex;gap:12px}
.cl-plans .cl-ticks svg{color:var(--acc)}
.cl-plans .cl-pcard>:is(a,button,span).cl-btn{margin-top:auto}
.cl-plans .cl-pcard .cl-btn.cl-bo{padding:0 30px;background:var(--fill);color:var(--fill-fg);border:1px solid var(--fill)}
.cl-plans .cl-pcard .cl-btn.cl-bo:hover{background:var(--fill-h);border-color:var(--fill-h)}
.cl-plans .cl-hi .cl-btn.cl-bv{background:var(--fill-fg);color:var(--fill);border-color:var(--fill-fg)}
.cl-plans .cl-hi .cl-btn.cl-bv:hover{background:var(--cl-bg);border-color:var(--cl-bg)}
.cl-plans .cl-packs .cl-btn{min-height:46px;padding:0 16px}
.cl-plans.cl-has-packs{padding-bottom:0}
.cl-plans.cl-after-plans{padding-top:72px}
.cl-plans .cl-packs{border-top:1px solid var(--fgc);border-bottom:1px solid var(--rule);display:grid;grid-template-columns:190px;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);align-items:center}
.cl-plans .cl-packs-head{padding:24px 0}
.cl-plans .cl-packs-head .lb{color:var(--fgc)}
.cl-plans .cl-packs-head .se{font-size:24px;font-style:italic;margin-top:6px;line-height:1.6}
.cl-plans .cl-pack{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;padding:22px;border-left:1px solid var(--rule)}
.cl-plans .cl-pack>div:first-child{flex:1 1 9em}
.cl-plans .cl-pack-name{font-size:25px;line-height:1.05}
.cl-plans .cl-pack .mut{font-size:14px}
.cl-plans .cl-pack-buy{display:flex;align-items:center;gap:16px;justify-content:space-between}
.cl-plans .cl-pack-price{font-size:26px;white-space:nowrap}

/* 7 Coaches */
.cl-coaches .cl-h2{margin:0 0 64px}
.cl-coaches .ix+.cl-h2{margin-top:48px}
.cl-coaches .cl-cgrid{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:96px;align-items:start}
.cl-coaches .cl-clist{border-bottom:1px solid var(--rule)}
.cl-coaches .cl-cn{width:100%;display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:14px 0;background:none;border:0;border-top:1px solid var(--rule);border-radius:0;cursor:pointer;text-align:left;color:inherit;font:inherit}
.cl-coaches .cl-cn .se{font-size:68px;line-height:1.05;color:var(--dim)}
.cl-coaches .cl-cn .lb{white-space:nowrap}
.cl-coaches .cl-cn:hover .se,.cl-coaches .cl-cn:focus-visible .se,.cl-coaches .cl-cn[aria-current=true] :is(.se,.lb){color:var(--fgc)}
.cl-coaches .cl-cfig{display:flex;flex-direction:column;gap:18px}
.cl-coaches .cl-zm{height:700px}
.cl-coaches .cl-zm img{object-position:50% 30%}
.cl-coaches figcaption{display:flex;flex-direction:column;gap:12px}
.cl-coaches figcaption .lb{color:var(--fgc)}
.cl-coaches .cl-bio{font-size:32px;line-height:1.15}
.cl-coaches .cl-clink{align-self:flex-start;gap:10px;color:var(--acc)}

/* 8 Numbers */
.cl-numbers.cl-s{padding-top:112px;padding-bottom:112px}
.cl-numbers .cl-ngrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.cl-numbers .cl-n{padding:8px 36px;border-left:1px solid var(--rule)}
.cl-numbers .cl-nv{font-size:168px;line-height:.85;font-variant-numeric:tabular-nums}
.cl-numbers .cl-nl{margin-top:16px;font:500 11px/1.3 var(--site-font-body);letter-spacing:.2em;text-transform:uppercase;color:var(--mut)}

/* 9 Gallery */
.cl.cl-room{padding:8px}
.cl-room .cl-rgrid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-template-rows:380px 380px;gap:8px}
.cl-room .cl-rgrid>li:nth-child(1){grid-column:1/9;grid-row:1/2}
.cl-room .cl-rgrid>li:nth-child(2){grid-column:9/13;grid-row:1/3}
.cl-room .cl-rgrid>li:nth-child(3){grid-column:1/5;grid-row:2/3}
.cl-room .cl-rgrid>li:nth-child(4){grid-column:5/9;grid-row:2/3}
.cl-room .cl-rgrid[data-few]{grid-template-rows:380px;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);grid-template-columns:none}
.cl-room .cl-rgrid[data-few]>li{grid-column:auto;grid-row:auto}
.cl-room .cl-tile,.cl-room .cl-zm{height:100%}
.cl-room .cl-rvl{padding:10px 14px}
.cl-room .cl-rgrid>li:nth-child(2) img{object-position:50% 30%}
.cl-room .cl-rfoot{display:flex;justify-content:space-between;align-items:center;padding:22px 64px 14px}
.cl-room .cl-all{background-color:transparent;border:0;border-radius:0;padding:0;color:var(--fgc);cursor:pointer}

/* 10 Members */
.cl-members .cl-lead{margin:0 0 80px}
.cl-members .ix+.cl-lead{margin-top:56px}
.cl-members .cl-lead blockquote{font-size:92px;line-height:1;letter-spacing:-.025em;max-width:1160px}
.cl-members figcaption{margin-top:24px}
.cl-members figcaption .lb{color:var(--fgc)}
.cl-members figcaption .mut{font-size:13px}
.cl-members .cl-mgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:64px}
.cl-members .cl-mgrid figure{border-top:1px solid var(--rule);padding-top:22px}
.cl-members .cl-mgrid blockquote{font-size:30px;line-height:1.2}
.cl-members .cl-mgrid figcaption{margin-top:14px}

/* 11 Visit */
.cl-visit .cl-vgrid{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:96px;align-items:center}
.cl-visit .cl-vgrid[data-no-map]{grid-template-columns:minmax(0,1fr)}
.cl-visit .cl-map{border:1px solid var(--rule)}
.cl-visit .cl-map:hover{border-color:var(--fgc)}
.cl-visit .cl-mapbox{position:relative;display:block;height:620px;background:color-mix(in srgb,var(--cl-bg) 93%,var(--cl-ink));overflow:hidden}
.cl-visit .cl-mapbox>svg{position:absolute;inset:0;width:100%;height:100%}
.cl-visit .cl-mapbox>svg g{stroke:var(--cl-paper)}
.cl-visit .cl-mapbox>svg rect{fill:color-mix(in srgb,var(--cl-green) 15%,var(--cl-bg))}
.cl-visit .cl-pin{position:absolute;left:50%;top:50%;translate:-50% -100%;display:flex;flex-direction:column;align-items:center}
.cl-visit .cl-pin>span:nth-child(1){background:var(--cl-ink);color:var(--cl-paper);font:500 11px/1.3 var(--site-font-body);letter-spacing:.18em;text-transform:uppercase;padding:10px 14px;white-space:nowrap}
.cl-visit .cl-pin>span:nth-child(2){width:2px;height:22px;background:var(--cl-ink)}
.cl-visit .cl-pin>span:nth-child(3){width:12px;height:12px;background:var(--cl-green);border:2px solid var(--cl-paper)}
.cl-visit .cl-maphint{position:absolute;bottom:0;left:0;background:var(--cl-paper);color:var(--cl-ink);font-size:13px;padding:8px 14px}
.cl-visit .cl-vside{display:flex;flex-direction:column;gap:26px}
.cl-visit .cl-addr{display:flex;gap:12px;white-space:pre-line}
.cl-visit .cl-addr svg{color:var(--acc);margin-top:3px;flex:0 1 auto;min-width:0}
.cl-visit .cl-hours li{display:flex;justify-content:space-between;gap:12px;padding:14px 0;border-bottom:1px solid var(--rule)}
.cl-visit .cl-hours li[aria-current]{padding:14px;background:var(--fgc);color:var(--bgc);border-bottom:0}
.cl-visit .cl-hours li>span:last-child{font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap}
.cl-visit .cl-vgo{display:flex;gap:10px;flex-wrap:wrap}
.cl-visit .cl-reach{font-size:14px;color:var(--mut)}

/* 12 Questions */
.cl-faq .cl-fgrid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:96px}
.cl-faq .ix+.cl-h2{margin-top:48px}
.cl-faq .cl-flist{border-bottom:1px solid var(--rule)}
.cl-faq details{border-top:1px solid var(--rule)}
.cl-faq details:first-child{border-top-color:var(--fgc)}
.cl-faq summary{list-style:none;width:100%;min-height:96px;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 0;cursor:pointer}
.cl-faq summary::-webkit-details-marker{display:none}
.cl-faq summary .se{font-size:36px;line-height:1.1}
.cl-faq .cl-box{flex:none;width:44px;height:44px;display:flex;align-items:center;justify-content:center;border:1px solid var(--fgc)}
.cl-faq details[open] .cl-box svg{rotate:180deg}
.cl-faq details>p{padding:0 64px 28px 0;max-width:720px;color:var(--mut)}
.cl-faq .cl-ask{margin-top:28px}
.cl-faq .cl-ask a{color:var(--acc)}

/* 13 Closing */
.cl.cl-close{height:760px;overflow:hidden;background:var(--cl-hero);color:var(--cl-hero-fg);--fgc:var(--cl-hero-fg);--bgc:var(--cl-hero);--focus:var(--cl-hero-fg)}
.cl-close .cl-close-img{position:absolute;inset:0;object-position:center}
.cl-close .cl-wash{position:absolute;inset:0;background:linear-gradient(to top,${WASH(88)},${WASH(50)} 55%,${WASH(35)})}
.cl-close .cl-close-body{position:absolute;left:72px;right:72px;bottom:80px;display:flex;justify-content:space-between;align-items:flex-end;gap:48px}
.cl-close h2{font-family:var(--site-font-heading);font-size:152px;line-height:.88;letter-spacing:-.03em;white-space:pre-line}
.cl-close .cl-close-side{display:flex;flex-direction:column;gap:20px;max-width:380px}
.cl-close .cl-close-side>p{font-size:18px}
.cl-close .cl-btn{align-self:flex-start}

/* Motion: the board's, only for a visitor who has not asked for less,
   and never hiding anything: entrances move, nothing fades or waits for
   a scroll. */
@keyframes cl-rise{from{transform:translateY(.25em)}}
@keyframes cl-lift{from{transform:translateY(8px)}}
@media (prefers-reduced-motion: no-preference){
.cl-hero .cl-hero-h{animation:cl-rise ${M.ceiling}ms cubic-bezier(.2,.7,.2,1) both}
.cl-hero .cl-hero-row{animation:cl-lift ${M.ceiling}ms .2s ease-out both}
.cl .cl-btn,.cl .cl-btn.cl-bo,.cl .cl-chip{transition:background-color .2s,color .2s,border-color .2s,transform .12s}
.cl .cl-btn:active,.cl .cl-btn.cl-bo:active,.cl .cl-chip:active{transform:scale(.98)}
.cl .cl-ul{transition:background-size ${M.slow}ms}
.cl .cl-tile img{transition:transform ${M.ceiling}ms cubic-bezier(.2,.7,.2,1)}
.cl .cl-tile:hover img{transform:scale(1.04)}
.cl .cl-rvl{transition:translate ${M.slow}ms}
.cl-tt .cl-trow{transition:background-color .2s}
.cl-plans .cl-pcard,.cl-visit .cl-map{transition:border-color .2s,background-color .2s}
.cl-coaches .cl-cn .se{transition:color .2s}
.cl-faq .cl-box svg{transition:rotate ${M.slow}ms cubic-bezier(.2,.7,.2,1)}
}

${PHONE}{
.cl{font-size:15px}
.cl.cl-s,.cl.cl-pad{padding:72px 20px}
.cl .cl-h2{font-size:50px}
.cl .cl-btn,.cl .cl-btn.cl-bo{min-height:52px}
.cl .cl-btn{padding:0 24px}
.cl .cl-btn.cl-bo{padding:0 22px}
.cl .cl-sm{min-height:46px;padding:0 22px}
.cl .cl-btn.cl-bo.cl-sm{padding:0 16px}
.cl .cl-chip{padding:0 6px}
.cl .cl-head{flex-direction:column;align-items:flex-start;gap:18px}
.cl .cl-ix-gap{margin-top:28px}

.cl.cl-hero{height:auto;min-height:780px;display:flex;align-items:flex-end}
.cl-hero .cl-hero-img{object-position:62% 50%}
.cl-hero .cl-wash{background:linear-gradient(to top,${WASH(88)} 0%,${WASH(54)} 40%,${WASH(10)} 68%,${WASH(50)} 100%)}
.cl-hero .cl-hero-body{position:relative;inset:auto;flex:1;min-width:0;padding:96px 20px 36px;gap:24px}
.cl-hero .cl-hero-h{font-size:72px;overflow-wrap:anywhere}
/* A long headline or word is set smaller and wraps, and the opening grows: never cut off. */
.cl-hero .cl-hero-h[data-len=l]{font-size:48px}
.cl-hero .cl-hero-row{flex-direction:column;align-items:stretch;gap:22px;padding-top:0;border-top:0}
.cl-hero .cl-hero-row>p{max-width:350px;font-size:16px}

.cl-first .cl-first-grid{grid-template-columns:minmax(0,1fr);gap:32px}
.cl-first .ix+.cl-first-grid{margin-top:32px}
.cl-first h2{font-size:44px}

.cl-floors .cl-head{margin-bottom:40px}
.cl-floors .cl-tiles{grid-template-columns:minmax(0,1fr);gap:48px}
.cl-floors .cl-zm{height:260px}
.cl-floors h3{font-size:48px}

.cl-tt .cl-tt-head{gap:22px;margin:0 0 18px}
.cl-tt .ix+.cl-tt-head{margin-top:28px}
.cl-tt .cl-days{gap:14px;overflow-x:auto;margin:0 -20px;padding:0 20px;align-self:stretch}
.cl-tt .cl-show{gap:16px;margin:0 0 18px;padding:0 0 6px}
.cl-tt .cl-rowhead{display:none}
.cl-tt .cl-trow{grid-template-columns:96px minmax(0,1fr);gap:4px 14px;align-items:start;padding:20px 12px;margin:0 -12px}
.cl-tt .cl-t{font-size:40px}
.cl-tt .cl-what{display:block}
.cl-tt h3{font-size:26px;line-height:1.05}
.cl-tt .cl-len{margin-top:4px}
.cl-tt .cl-len>span{display:inline}
.cl-tt .cl-inc-wrap,.cl-tt .cl-inc-wrap:empty{display:block;margin-top:6px}
.cl-tt .cl-coach,.cl-tt .cl-rm{display:none}
.cl-tt ul[data-rooms] .cl-trow{grid-template-columns:96px minmax(0,1fr)}
.cl-tt .cl-state{grid-column:1/3;display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:12px}

.cl-batches .cl-head{gap:16px;margin:0 0 32px}
.cl-batches .ix+.cl-head{margin-top:28px}
.cl-batches .cl-bgrid{grid-template-columns:minmax(0,1fr)}
.cl-batches .cl-bcard{padding:28px 0;border-left:0;border-top:1px solid var(--rule)}
.cl-batches .cl-btime{font-size:56px}
.cl-batches h3{font-size:30px}

.cl-plans .cl-head{gap:16px;margin:0 0 36px}
.cl-plans .ix+.cl-head{margin-top:28px}
.cl-plans .cl-pcards{grid-template-columns:minmax(0,1fr);gap:20px}
.cl-plans .cl-pcard{padding:32px 22px}
.cl-plans .cl-pcard h3{font-size:42px}
.cl-plans .cl-price{font-size:44px}
.cl-plans.cl-after-plans{padding-top:40px}
.cl-plans .cl-packs{display:block}
.cl-plans .cl-packs-head{padding:20px 0 8px}
.cl-plans .cl-pack{flex-direction:column;align-items:stretch;gap:12px;flex-wrap:nowrap;padding:20px 0;border-left:0;border-top:1px solid var(--rule)}
.cl-plans .cl-pack>div:first-child{flex:none}
.cl-plans .cl-pack-name{font-size:28px}

.cl-coaches .cl-h2{margin:0 0 32px}
.cl-coaches .ix+.cl-h2{margin-top:28px}
.cl-coaches .cl-cgrid{display:flex;flex-direction:column;gap:36px;align-items:stretch}
.cl-coaches .cl-cfig{order:-1}
.cl-coaches .cl-zm{height:440px}
.cl-coaches .cl-bio{font-size:26px}
.cl-coaches .cl-cn{padding:10px 0}
.cl-coaches .cl-cn .se{font-size:36px}

.cl-numbers.cl-s{padding-top:64px;padding-bottom:64px}
.cl-numbers .cl-ngrid{grid-template-columns:minmax(0,1fr)}
.cl-numbers .cl-n{padding:24px 0;border-left:0;border-top:1px solid var(--rule)}
.cl-numbers .cl-nv{font-size:96px}

.cl.cl-room{padding:12px 0}
.cl-room .cl-rgrid,.cl-room .cl-rgrid[data-few]{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none;grid-auto-flow:row;gap:6px}
.cl-room .cl-rgrid>li:nth-child(n){grid-column:auto;grid-row:auto;height:220px}
.cl-room .cl-rgrid>li:nth-child(1){grid-column:1/3;height:240px}
.cl-room .cl-rgrid:not([data-few])>li:nth-child(2){grid-column:1/3;height:240px;order:1}
.cl-room .cl-rgrid>li:nth-child(2) img{object-position:50% 25%}
.cl-room .cl-rfoot{padding:18px 20px 6px}

.cl-members .cl-lead{margin:0 0 40px}
.cl-members .ix+.cl-lead{margin-top:32px}
.cl-members .cl-lead blockquote{font-size:42px}
.cl-members .cl-mgrid{grid-template-columns:minmax(0,1fr);gap:28px}
.cl-members .cl-mgrid blockquote{font-size:24px}

.cl-visit .cl-vgrid{display:flex;flex-direction:column;align-items:stretch;gap:36px}
.cl-visit .cl-mapbox{height:360px}

.cl-faq .cl-fgrid{display:flex;flex-direction:column;gap:28px}
.cl-faq .ix+.cl-h2{margin-top:28px}
.cl-faq summary{min-height:72px}
.cl-faq summary .se{font-size:24px}

.cl.cl-close{height:640px}
.cl-close .cl-close-img{object-position:35% 50%}
.cl-close .cl-close-body{left:20px;right:20px;bottom:44px;flex-direction:column;align-items:stretch;gap:24px}
.cl-close h2{font-size:64px}
.cl-close .cl-close-side>p{font-size:16px}
}
@media (min-width: 1024px) and (max-width: 1279.98px){
.cl.cl-s,.cl.cl-pad{padding:104px 48px}
.cl .cl-h2{font-size:80px}
.cl-hero .cl-hero-body,.cl-close .cl-close-body{left:48px;right:48px}
.cl-hero .cl-hero-h{font-size:150px}
.cl-first h2{font-size:68px}
.cl-first .cl-first-grid,.cl-coaches .cl-cgrid,.cl-visit .cl-vgrid,.cl-faq .cl-fgrid{gap:56px}
.cl-tt .cl-rowhead,.cl-tt .cl-trow{grid-template-columns:120px minmax(0,1fr) 170px 150px 150px;gap:16px}
.cl-tt ul[data-rooms] :is(.cl-rowhead,.cl-trow){grid-template-columns:120px minmax(0,1fr) 130px 90px 150px 150px}
.cl-tt .cl-t{font-size:48px}
.cl-batches .cl-btime{font-size:68px}
.cl-plans .cl-pcard{padding:40px 28px}
.cl-plans .cl-packs{display:block}
.cl-plans .cl-pack{border-left:0;border-top:1px solid var(--rule);padding:20px 0}
.cl-coaches .cl-cn .se{font-size:52px}
.cl-numbers .cl-nv{font-size:120px}
.cl-members .cl-lead blockquote{font-size:72px}
.cl-close h2{font-size:112px}
}
`;

/**
 * The sheet, every selector led by \`.cl.cl\` (a section's own class, twice):
 * it outranks the look's dress rules for the house blocks
 * (\`:root [data-site-section] h2\`), which it replaces here.
 */
export const CLUB_CSS = RULES.replace(/\.cl(?![-\w])/g, ".cl.cl").replace(
    /(^|[\n},])(\s*)\.cl-/g,
    "$1$2.cl.cl.cl-",
);
