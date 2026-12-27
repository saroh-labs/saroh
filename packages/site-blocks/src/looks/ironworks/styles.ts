/**
 * Ironworks' own sheet (DEC-317, owner 22 Dec 2026: "match the designs with
 * the built ones"): the board's CSS (`FD-VT-Ironworks-Desk/Phone.dc.html`)
 * ported rule for rule, scoped to the look's sections (`.iw`).
 *
 * COLOURS ARE THE BUSINESS'S, NEVER FIXED. The board's ink, chalk and lime
 * are the palette's page ground, text and accent, taken once at the root
 * (`ironworksRoot`) before the alternating grounds (`look-dress.ts`) flip
 * `--site-*` inside every other section; a section reads its own ground
 * from `--site-bg`/`--site-fg` and whether it is a chalk one from `--iw-g`
 * (1 on a flipped section or a light band), which picks between the board's two values
 * where they differ (`.mk`'s grey, a lime button's edge).
 *
 * The desk board is 1440 wide and the phone board 390: below 1024px the
 * phone's sizes and stacking apply. Motion follows the board's, only under
 * `prefers-reduced-motion: no-preference`, and never hides content: an
 * entrance moves or scales (no fade, nothing waits for a scroll).
 */

import { LOOKS } from "@saroh/block-contract";

import { stripRun, stripSlide } from "../strip";

/** Written at the root, where `--site-*` are the palette's own. */
export function ironworksRoot(at: string): string {
    return `
            ${at} {
                --iw-ink: hsl(var(--site-bg));
                --iw-chalk: hsl(var(--site-fg));
                --iw-lime: hsl(var(--site-accent));
                --iw-lime-fg: hsl(var(--site-accent-fg));
                --iw-body: hsl(var(--site-body));
                --iw-line: hsl(var(--site-border));
                --iw-surface: hsl(var(--site-surface));
                --iw-g: 0;
            }
            ${at} :is([data-site-band="inverse"], [data-site-band="accent"]) {
                --iw-g: 1;
            }`;
}

const PHONE = "@media (max-width: 1023.98px)";

/** A header over the opening photo with no wash: the photo, and the board's rule under it. */
export function bareOverPhoto(header: string, rule: string): string {
    return `
            ${header}[data-site-header-layout="overPhoto"] {
                background: transparent;
                background-image: none;
                border-bottom: ${rule};
            }`;
}

/** A header over the opening photo reads in the page's own ink, edge to edge. */
export function overPhotoInk(header: string): string {
    return `
            ${header}[data-site-header-layout="overPhoto"] > div {
                --site-fg: var(--site-band-ink);
                --site-body: var(--site-band-ink);
                --site-border: var(--site-band-ink);
                --site-surface: var(--site-band-paper);
                max-width: none;
            }`;
}

/** The board's person mark before Sign in, as a mask the text colour fills. */
const PERSON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='8' r='4'/%3E%3Cpath d='M4 21a8 8 0 0 1 16 0'/%3E%3C/svg%3E")`;

/** The gym looks' own motion (`LOOKS.<id>.motion`): how long a move may take. */
const M = LOOKS.ironworks.motion;

/**
 * The house header and footer (menu sheet, account, bag kept) in the
 * board's dress: over the photo with a hairline, not a wash; the name in
 * the display face with its line beside it; the menu in small capitals;
 * the main button the lime one. The footer's name as the board's.
 */
export function ironworksChrome(at: string): string {
    const h = `${at} [data-site-header]`;
    const m = `${at} [data-site-look-menu]`;
    return `
            ${h}[data-site-header-layout="overPhoto"] {
                background: transparent;
                background-image: none;
                border-bottom: 1px solid color-mix(in srgb, var(--iw-chalk) 22%, transparent);
            }
${overPhotoInk(h)}
            ${h} > div {
                padding: 12px 20px;
            }
            ${h} [data-site-wordmark] {
                display: block;
                font-size: 30px;
                line-height: 0.9;
            }
            ${h} [data-site-wordmark-tag] {
                display: block;
                margin-top: 3px;
                font-size: 9px;
                line-height: 1.2;
                letter-spacing: 0.22em;
            }
            ${h} nav a {
                font-weight: 600 !important;
                letter-spacing: 0.04em;
            }
            ${h} [data-site-header-action] {
                height: auto;
                min-height: 48px;
                padding: 0 20px;
                border: 2px solid var(--iw-lime);
                border-radius: 0;
                background: var(--iw-lime);
                color: var(--iw-lime-fg);
                font: 800 15px/1 var(--site-font-body);
                letter-spacing: 0.06em;
                text-transform: uppercase;
            }
            ${h} [data-site-menu-button] {
                width: 48px;
                height: 48px;
                border-radius: 0;
                background: transparent;
                color: hsl(var(--site-fg));
                border: 1.5px solid color-mix(in srgb, hsl(var(--site-fg)) 60%, transparent);
            }
            /* Sign in, as the board's plain bold word (a person before it on a desk). */
            ${h} span.contents > button:not([aria-label]) {
                height: 44px;
                padding: 0 10px;
                border-radius: 0;
                background: transparent;
                color: hsl(var(--site-fg));
                font: 700 14px/1 var(--site-font-body);
            }
            ${h} > div > div:last-child {
                gap: 4px;
            }
            ${h} [data-site-header-action]:hover {
                background: var(--iw-ink);
                color: var(--iw-lime);
            }
            /* The board's phone header says the line without the town. */
            ${h} [data-site-wordmark-town] {
                display: none;
            }
            @media (min-width: 1024px) {
                ${h} > div {
                    padding: 18px 64px;
                }
                ${h} [data-site-wordmark] {
                    font-size: 40px;
                }
                ${h} [aria-label$=", home"] > span {
                    display: flex;
                    align-items: baseline;
                    gap: 14px;
                }
                ${h} [data-site-wordmark-tag] {
                    margin-top: 0;
                    font-size: 11px;
                    letter-spacing: 0.24em;
                }
                ${h} [data-site-wordmark-town] {
                    display: inline;
                }
                ${h} nav {
                    gap: 32px;
                }
                ${h} [data-site-header-action] {
                    min-height: 52px;
                    padding: 0 24px;
                }
                ${h} nav a {
                    padding-top: 8px;
                }
                ${h} > div > div:last-child {
                    gap: 22px;
                }
                ${h} span.contents > button:not([aria-label]) {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    padding: 0;
                    font-size: 15px;
                }
                ${h} span.contents > button:not([aria-label])::before {
                    content: "";
                    width: 18px;
                    height: 18px;
                    background: currentColor;
                    -webkit-mask: ${PERSON} center / contain no-repeat;
                    mask: ${PERSON} center / contain no-repeat;
                }
            }
            /* The phone menu (board 15): the mark, the pages set huge, Book and Sign in at the foot. */
            ${m} > div:first-child {
                flex-direction: row-reverse;
                padding: 14px 20px 0;
            }
            ${m} > div:first-child > span {
                display: none;
            }
            ${m} > div:first-child > a {
                font: 900 30px/0.9 var(--site-font-heading);
                font-stretch: 62%;
                text-transform: uppercase;
            }
            ${m} [data-site-wordmark-tag] {
                display: none;
            }
            ${m} [aria-label="Close menu"] {
                border: 1.5px solid currentColor;
                border-radius: 0;
            }
            ${m} > nav {
                margin-top: 40px;
                padding: 0 20px;
                border-top: 0;
            }
            ${m} > nav a {
                min-height: 0;
                padding: 10px 0;
                border-bottom: 2px solid hsl(var(--site-border));
                font: 900 64px/0.84 var(--site-font-heading);
                font-stretch: 62%;
                letter-spacing: -0.005em;
                text-transform: uppercase;
            }
            ${m} > nav a svg {
                display: none;
            }
            ${m} [data-site-menu-visit] {
                padding: 20px 20px 0;
            }
            ${m} > div:has(> a[href^="tel:"], > a[href$="/account"]) {
                display: contents;
            }
            ${m} > div:has(> a[href$="/account"]) > a:not([href$="/account"]) {
                margin: 0 20px;
                align-self: flex-start;
            }
            ${m} > div.mt-auto {
                padding: 32px 20px 0;
            }
            ${m}:not(:has(a[href$="/account"])) > div.mt-auto {
                padding-bottom: 28px;
            }
            ${m} > div.mt-auto > a,
            ${m} a[href$="/account"] {
                height: 52px;
                border: 2px solid var(--iw-lime);
                border-radius: 0;
                font: 800 15px/1 var(--site-font-body);
                letter-spacing: 0.06em;
                text-transform: uppercase;
            }
            /* Sign in, the board's second button, under Book. */
            ${m} a[href$="/account"] {
                order: 1;
                justify-content: center;
                margin: 10px 20px 28px;
                border-color: currentColor;
            }
            ${m} a[href$="/account"] svg {
                display: none;
            }
            ${m} a[href$="/account"] span {
                text-decoration: none;
            }
            ${at} [data-site-footer] [data-site-footer-name] {
                font-size: clamp(72px, 6.7vw, 96px);
                line-height: 0.84;
            }`;
}

const RULES = `
.iw{
  --bgc:hsl(var(--site-bg));--fgc:hsl(var(--site-fg));
  --g:var(--iw-g,0);
  --mk:color-mix(in srgb,color-mix(in srgb,var(--iw-ink) 79%,var(--iw-chalk)) calc(var(--g)*100%),var(--iw-body));
  --rowhov:color-mix(in srgb,var(--iw-chalk) 92%,var(--iw-ink));
  --bvedge:color-mix(in srgb,var(--iw-ink) calc(var(--g)*100%),var(--iw-lime));
  position:relative;box-sizing:border-box;background:var(--bgc);color:var(--fgc);
  font:400 17px/1.5 var(--site-font-body);text-align:left;
}
.iw *,.iw *::before,.iw *::after{box-sizing:border-box}
.iw :is(h1,h2,h3,p,ul,blockquote,figure){margin:0}
.iw :is(h1,h2,h3){color:inherit}
.iw a{color:inherit}
.iw .iw-in{max-width:1312px;margin:0 auto}
.iw.iw-pad{padding:108px 64px}
.iw .d{font-family:var(--site-font-heading);font-stretch:62%;font-weight:900;text-transform:uppercase;line-height:.84;letter-spacing:-.005em;font-variant-numeric:tabular-nums}
.iw :is(h1,h2).d{white-space:pre-line}
.iw .lb{font:700 12px/1.2 var(--site-font-body);letter-spacing:.16em;text-transform:uppercase}
.iw .mk{color:var(--mk)}
.iw .iw-ph{display:block;width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.15)}
.iw .iw-scrim{position:absolute;inset:0;background:linear-gradient(180deg,rgb(14 14 14/0) 35%,rgb(14 14 14/.88) 100%);background:linear-gradient(180deg,transparent 35%,color-mix(in srgb,var(--iw-ink) 88%,transparent) 100%)}
.iw .iw-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:0 24px;font:800 15px/1 var(--site-font-body);letter-spacing:.06em;text-transform:uppercase;text-decoration:none;border:2px solid transparent;border-radius:0;cursor:pointer;white-space:nowrap;color:inherit;background:transparent}
.iw .iw-btn:disabled,.iw .iw-btn[aria-disabled=true]{background:transparent;color:var(--mk);border-color:var(--mk);cursor:not-allowed}
.iw .iw-bv{background:var(--iw-lime);color:var(--iw-lime-fg);border-color:var(--bvedge)}
.iw .iw-bv:hover{background:var(--iw-ink);color:var(--iw-lime);border-color:var(--iw-lime)}
.iw .iw-bo{border-color:currentColor}
.iw .iw-bo:hover{background:var(--fgc);color:var(--bgc)}
.iw .iw-big{min-height:60px;padding:0 30px;font-size:16px}
.iw .iw-wide{width:100%}
.iw :is(a,button,input,summary):focus-visible{outline:3px solid var(--iw-lime);outline-offset:3px;box-shadow:0 0 0 6px var(--iw-ink)}
.iw .iw-ul{text-decoration:none;background:linear-gradient(currentColor,currentColor) 0 100%/0 2px no-repeat}
.iw .iw-ul:hover{background-size:100% 2px}
.iw .iw-tag{display:inline-flex;align-items:center;gap:6px;font:700 12px/1 var(--site-font-body);letter-spacing:.1em;text-transform:uppercase;padding:7px 10px;border:1.5px solid currentColor}
.iw .iw-tag-full{background:var(--fgc);color:var(--bgc);border-color:var(--fgc)}
.iw .iw-card:hover{box-shadow:8px 8px 0 var(--fgc)}
.iw .iw-tile{display:block;text-decoration:none;position:relative;overflow:hidden;background:var(--iw-surface)}
.iw .iw-tile:hover .iw-go{background:var(--iw-chalk);color:var(--iw-ink);padding-left:10px}
.iw .iw-pic{display:block;padding:0;border:0;background:var(--iw-surface);width:100%;height:100%;position:relative;overflow:hidden}
.iw .iw-chip{border:2px solid var(--fgc);border-radius:0;background:transparent;color:var(--fgc);cursor:pointer;font-family:inherit}
.iw .iw-chip:hover{background:var(--rowhov)}
.iw .iw-chip[aria-selected=true]{background:var(--fgc);color:var(--bgc)}
.iw .iw-fchip{min-height:44px;padding:0 16px;border:2px solid currentColor;border-radius:0;background:transparent;color:inherit;cursor:pointer;font:800 13px/1 var(--site-font-body);letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}
.iw .iw-fchip:hover{background:rgb(127 127 127/.15)}
.iw .iw-fchip[aria-pressed=true]{background:var(--fgc);color:var(--bgc);border-color:var(--fgc)}
.iw .iw-lnk{background:none;border:0;padding:0;min-height:44px;font:700 14px/1 var(--site-font-body);text-decoration:underline;text-underline-offset:3px;color:inherit;cursor:pointer}
.iw .iw-ic{width:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;border:1.5px solid currentColor;background:transparent;color:inherit;border-radius:0;flex:none;cursor:pointer}
.iw .iw-ic:hover{background:var(--iw-chalk);color:var(--iw-ink)}
.iw .iw-note{padding:40px 0;font-size:18px;font-weight:600;border-bottom:2px solid var(--fgc)}
.iw .iw-lbh{font:400 17px/1.5 var(--site-font-body);letter-spacing:normal;text-transform:none}
.iw .iw-mono{width:56px;height:56px;flex:none;display:inline-flex;align-items:center;justify-content:center;background:var(--fgc);color:var(--bgc);font:900 28px/1 var(--site-font-heading);font-stretch:62%;text-transform:uppercase}
.iw .iw-sk{background:color-mix(in srgb,var(--fgc) 10%,transparent)}

/* The phone's bar (board 14): the next class beside Book. */
.iw.iw-bar{position:fixed;display:flex;align-items:center;gap:12px;padding:12px 20px calc(16px + env(safe-area-inset-bottom));background:var(--iw-ink);color:var(--iw-chalk);border-top:2px solid var(--iw-chalk);font-size:17px}
.iw-bar .iw-bar-next{flex:1;min-width:0}
.iw-bar .iw-bar-next .lb{font-size:10px}
.iw-bar .iw-bar-next p{font:700 14px/1.25 var(--site-font-body);margin-top:3px}
.iw-bar .iw-btn{flex:none}
.iw-bar .iw-btn:only-child{flex:1}

/* The footer (board 14): the name huge, three lists, the copyright. */
.iw.iw-foot{padding:80px 64px 48px;border-top:2px solid var(--iw-chalk);background:var(--iw-ink);color:var(--iw-chalk)}
.iw-foot .iw-foot-grid{display:grid;grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr));gap:48px;max-width:1312px;margin:0 auto}
.iw-foot .iw-foot-lead{display:flex;flex-direction:column;gap:12px}
.iw-foot .iw-foot-lead .d{font-size:96px;display:flex;flex-direction:column;gap:12px}
.iw-foot [data-site-wordmark-tag]{margin:0;font:700 12px/1.2 var(--site-font-body);font-stretch:normal;letter-spacing:.16em}
.iw-foot .iw-foot-lead .mk{font-size:15px}
.iw-foot ul{list-style:none;padding:0;margin:14px 0 0;display:flex;flex-direction:column;gap:2px}
.iw-foot ul.iw-foot-more{margin-top:2px}
.iw-foot li a{display:inline-flex;align-items:center;min-height:36px;font-size:16px}
.iw-foot h2.lb{margin:0;display:inline}
.iw-foot .iw-foot-end{display:flex;flex-wrap:wrap;gap:4px 20px;align-items:center;max-width:1312px;margin:40px auto 0;border-top:1px solid hsl(var(--site-border));padding-top:20px;font-size:13px}
.iw-foot .iw-foot-owner{max-width:1312px;margin:8px auto 0;font-size:13px}

/* Section heads: the big heading left, its line right. */
.iw .iw-head{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:56px;gap:32px}
.iw .iw-h2{font-size:116px}
.iw .iw-head p{font-size:18px;max-width:400px}

/* 1 Hero */
.iw.iw-hero{height:900px;overflow:hidden;background:var(--iw-ink);color:var(--iw-chalk)}
.iw-hero .iw-hero-img{position:absolute;inset:0;object-position:60% 50%}
.iw-hero .iw-wash1{position:absolute;inset:0;background:linear-gradient(90deg,color-mix(in srgb,var(--iw-ink) 94%,transparent) 0%,color-mix(in srgb,var(--iw-ink) 72%,transparent) 42%,color-mix(in srgb,var(--iw-ink) 15%,transparent) 72%,color-mix(in srgb,var(--iw-ink) 35%,transparent) 100%)}
.iw-hero .iw-wash2{position:absolute;inset:0;background:linear-gradient(180deg,color-mix(in srgb,var(--iw-ink) 60%,transparent) 0%,transparent 18%,transparent 70%,color-mix(in srgb,var(--iw-ink) 90%,transparent) 100%)}
.iw-hero .iw-hero-body{position:absolute;left:64px;top:132px;z-index:3;display:flex;flex-direction:column;gap:24px;max-width:860px}
.iw-hero h1{font-size:196px;margin-left:-4px}
.iw-hero .iw-hero-line{font-size:20px;max-width:520px}
.iw-hero .iw-hero-go{display:flex;gap:14px;align-items:center}
.iw-hero .iw-next{position:absolute;right:64px;bottom:44px;z-index:3;display:flex;flex-direction:column;align-items:flex-end;gap:6px;text-align:right;background:transparent;border:0;color:var(--iw-chalk);text-decoration:none;padding:8px}
.iw-hero .iw-next .d{font-size:56px}
.iw-hero .iw-next-line{font:600 16px/1.3 var(--site-font-body)}
.iw-hero .iw-next-phone{display:none}
.iw .iw-w{display:inline-block}
.iw-strip{display:flex;overflow:hidden;white-space:nowrap;padding:22px 0;border-top:2px solid var(--iw-chalk);border-bottom:2px solid var(--iw-chalk);background:var(--iw-ink);color:var(--iw-chalk)}
.iw-strip .d{font-size:44px}
.iw.iw-strip .iw-strip-run{justify-content:space-between;padding:0 64px;position:relative}
${stripRun("iw")}
.iw-strip i{display:block;width:14px;height:14px;background:var(--iw-chalk)}

/* 2 First class */
.iw-first .iw-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:64px;align-items:end}
.iw-first h2{font-size:200px;margin-top:20px}
.iw-first .iw-side{display:flex;flex-direction:column;gap:28px;padding-bottom:12px}
.iw-first .iw-side>p{font-size:22px;line-height:1.45}
.iw-first ul{list-style:none;padding:0;display:flex;flex-direction:column;gap:14px;font-weight:600;font-size:18px}
.iw-first li{display:flex;gap:12px;align-items:center;border-top:2px solid var(--fgc);padding-top:14px}
.iw-first .iw-btn{min-height:60px;padding:0 32px;font-size:16px}

/* 3 Classes */
.iw-classes .iw-head p{max-width:420px;font-size:19px}
.iw-classes .iw-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
.iw-classes .iw-tile{height:600px}
.iw-classes .iw-tile-words{position:absolute;left:24px;right:24px;bottom:26px;display:flex;flex-direction:column;gap:12px;color:var(--iw-chalk)}
.iw-classes .iw-tile-words .d{font-size:54px}
.iw-classes .iw-tile-line{font-size:16px;font-weight:500;line-height:1.4}
.iw-classes .iw-go{display:flex;gap:8px;align-items:center;font:800 13px/1 var(--site-font-body);letter-spacing:.12em;text-transform:uppercase;border-top:2px solid var(--iw-chalk);padding-top:14px;padding-bottom:10px}
.iw-classes .iw-tile-blank{position:absolute;inset:0;background:var(--iw-surface)}

/* 4 Timetable */
.iw-tt .iw-head{margin-bottom:44px}
.iw-tt .iw-head p{max-width:380px}
.iw-tt .iw-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.iw-tt .iw-day{height:76px;display:flex;align-items:center;justify-content:center;gap:12px;font:700 13px/1 var(--site-font-body);letter-spacing:.14em;text-transform:uppercase}
.iw-tt .iw-day .d{font-size:40px;letter-spacing:0}
.iw-tt .iw-filters{display:flex;gap:6px;margin-top:18px;flex-wrap:wrap}
.iw-tt .iw-rows{margin-top:12px}
.iw-tt .iw-row{display:grid;grid-template-columns:220px minmax(0,1fr) 240px 300px 210px;gap:24px;align-items:center;border-bottom:2px solid var(--fgc);padding:26px 12px}
.iw-tt .iw-row:hover{background:var(--rowhov)}
.iw-tt .iw-t{font-size:84px}
.iw-tt .iw-t small{font-size:30px;margin-left:4px}
.iw-tt .iw-what{display:flex;flex-direction:column;gap:6px;align-items:flex-start}
.iw-tt h3{font:800 24px/1.1 var(--site-font-body);text-transform:uppercase;letter-spacing:.02em}
.iw-tt .iw-what .mk{font-size:16px}
.iw-tt .iw-coach{display:flex;gap:12px;align-items:center;font-size:16px;font-weight:600}
.iw-tt .iw-face{width:48px;height:48px;flex:none;display:inline-flex;align-items:center;justify-content:center;background:var(--fgc);color:var(--bgc);font:900 22px/1 var(--site-font-heading);font-stretch:62%;text-transform:uppercase}
.iw-tt img.iw-face{filter:grayscale(1)}
.iw-tt .iw-state{display:flex;flex-direction:column;gap:6px;align-items:flex-start}
.iw-tt .iw-places{font:700 15px/1.2 var(--site-font-body)}
.iw-tt .iw-wait-line{font-size:14px;font-weight:500}
.iw-tt .iw-act .iw-btn{min-width:200px}
.iw-tt .iw-coach-phone,.iw-tt .iw-phone-only,.iw-tt .iw-phone-only-tag{display:none}
.iw-tt .iw-rowtop,.iw-tt .iw-desk-tag{display:contents}
.iw-tt .iw-week{margin-top:28px}
.iw .iw-arrowlink{font:800 14px/1 var(--site-font-body);letter-spacing:.12em;text-transform:uppercase;display:inline-flex;gap:8px;align-items:center;min-height:44px}

/* 5 Batches */
.iw-batches .iw-head{margin-bottom:48px}
.iw-batches .iw-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;list-style:none;padding:0;margin:0}
.iw-batches .iw-bcard{border:2px solid var(--fgc);background:var(--bgc);padding:32px;display:flex;flex-direction:column;gap:22px;height:100%}
.iw-batches .iw-btop{display:flex;justify-content:space-between;align-items:center;gap:12px}
.iw-batches .iw-btop>span:last-child{font:700 14px/1 var(--site-font-body)}
.iw-batches .iw-btime{font-size:104px}
.iw-batches h3{font:800 24px/1.15 var(--site-font-body);text-transform:uppercase}
.iw-batches .iw-bdesc{font-size:15px;margin-top:4px}
.iw-batches .iw-bmeta{font-size:15px;margin-top:4px}
.iw-batches .iw-bmeta span+span::before{content:" · "}
.iw-batches .iw-one{font:600 14px/1 var(--site-font-body);align-self:center;min-height:44px;display:flex;align-items:center;background-color:transparent;border:0;color:inherit;cursor:pointer;padding:0}
.iw-batches .iw-bnote{margin-top:24px;font-size:15px}

/* 6 Memberships and packs */
.iw-plans .iw-head{margin-bottom:48px}
.iw-plans .iw-head p{max-width:380px}
.iw-plans .iw-seg-group{display:inline-flex;align-self:flex-start;border:2px solid var(--fgc);padding:3px}
.iw-plans .iw-seg{min-height:44px;padding:0 18px;border:0;background:transparent;color:inherit;font:800 13px/1 var(--site-font-body);letter-spacing:.1em;text-transform:uppercase;border-radius:0;cursor:pointer}
.iw-plans .iw-seg[aria-pressed=true]{background:var(--fgc);color:var(--bgc)}
.iw-plans .iw-pcards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;align-items:stretch;list-style:none;padding:0}
.iw-plans .iw-pcard{background:var(--bgc);color:var(--fgc);border:2px solid var(--fgc);padding:36px;display:flex;flex-direction:column;gap:20px;position:relative}
.iw-plans .iw-pcard+.iw-pcard{border-left:0}
.iw-plans .iw-pcard.iw-hi{background:var(--fgc);color:var(--bgc);border-color:var(--fgc);margin:-22px 0}
.iw-plans .iw-pcard .lb{padding:7px 0}
.iw-plans .iw-pcard.iw-hi .lb{background:var(--bgc);color:var(--fgc);align-self:flex-start;padding:7px 10px}
.iw-plans .iw-pcard h3{font-size:72px}
.iw-plans .iw-pline{font-size:16px;color:var(--mk)}
.iw-plans .iw-pcard.iw-hi .iw-pline{color:var(--iw-body)}
.iw-plans .iw-price{display:inline-flex;align-items:baseline;gap:8px;padding:6px 12px;border:2px dashed currentColor;flex-wrap:wrap}
.iw-plans .iw-price .d{font-size:52px}
.iw-plans .iw-price>span:last-child{font:600 15px/1 var(--site-font-body)}
.iw-plans .iw-gst{font-size:14px;margin-top:-12px}
.iw-plans .iw-ticks{list-style:none;padding:0;display:flex;flex-direction:column;gap:10px;flex:1}
.iw-plans .iw-ticks li{display:flex;gap:10px;align-items:flex-start;font-size:16px}
.iw-plans .iw-pcard .iw-btn{width:100%;margin-top:auto}
.iw-plans .iw-pcard .iw-bv{border-color:var(--iw-lime)}
.iw-plans .iw-pcard:not(.iw-hi) .iw-bv{border-color:var(--bvedge)}
.iw-plans .iw-pcard.iw-hi .iw-bo:hover{background:var(--bgc);color:var(--fgc)}
.iw-plans .iw-card.iw-hi:hover{box-shadow:8px 8px 0 var(--fgc)}
.iw-plans.iw-has-packs{padding-bottom:0}
.iw-plans.iw-after-plans{padding-top:64px}
.iw-plans .iw-packs{border:2px solid var(--fgc);display:grid;grid-template-columns:260px;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
.iw-plans .iw-packs-head{padding:28px;background:var(--fgc);color:var(--bgc);display:flex;flex-direction:column;justify-content:center;gap:6px}
.iw-plans .iw-packs-head .d{font-size:52px}
.iw-plans .iw-packs-head>span:last-child{font-size:14px;color:color-mix(in srgb,var(--bgc) 82%,var(--fgc))}
.iw-plans .iw-pack{padding:28px;display:flex;flex-direction:column;gap:12px;border-left:2px solid var(--fgc)}
.iw-plans .iw-pack .d{font-size:44px}
.iw-plans .iw-pack .mk{font-size:14px;margin-top:4px}
.iw-plans .iw-pack-price{font-weight:700;font-size:15px;margin-top:2px}
.iw-plans .iw-pack .iw-btn{align-self:flex-start}

/* 7 Coaches */
.iw-coaches .iw-lbhead{margin-bottom:56px}
.iw-coaches .iw-cgrid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:64px;align-items:start}
.iw-coaches .iw-cn{line-height:normal;display:flex;gap:24px;align-items:center;width:100%;text-align:left;background:transparent;border:0;border-bottom:2px solid var(--iw-line);color:var(--fgc);padding:20px 0;cursor:pointer;font-family:inherit}
.iw-coaches .iw-cn .nm{color:color-mix(in srgb,var(--fgc) 55%,var(--bgc));font-size:96px}
.iw-coaches .iw-cn:hover .nm,.iw-coaches .iw-cn[aria-current=true] .nm{color:var(--fgc)}
.iw-coaches .iw-cn[aria-current=true]{border-bottom-color:var(--fgc)}
.iw-coaches .iw-cn-img{width:88px;height:88px;object-fit:cover;filter:grayscale(1);flex:none}
.iw-coaches .iw-cn-blank{width:88px;height:88px;flex:none;background:var(--iw-surface)}
.iw-coaches .iw-cn-words{display:flex;flex-direction:column;gap:8px}
.iw-coaches .iw-cn-words>span:last-child{font-size:17px}
.iw-coaches .iw-panel{display:flex;flex-direction:column;gap:20px}
.iw-coaches .iw-panel-pic{height:640px;position:relative;overflow:hidden;background:var(--iw-surface)}
.iw-coaches .iw-panel-pic img{object-position:50% 25%}
.iw-coaches .iw-panel>p{font-size:18px}
.iw-coaches .iw-panel-go{display:flex;gap:14px;flex-wrap:wrap}
.iw-coaches .iw-phone-pic{display:none}

/* 8 Numbers */
.iw-numbers.iw-pad{padding:100px 64px}
.iw-numbers .iw-ngrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-top:2px solid var(--fgc);list-style:none;padding:0}
.iw-numbers .iw-n{padding:36px 28px;display:flex;flex-direction:column;gap:14px}
.iw-numbers .iw-n+.iw-n{border-left:2px solid var(--fgc)}
.iw-numbers .iw-n .d{font-size:180px}
.iw-numbers .iw-n>span:last-child{font:700 16px/1.3 var(--site-font-body);text-transform:uppercase;letter-spacing:.08em}

/* 9 The room */
.iw-room .iw-head{margin-bottom:40px}
.iw-room .iw-head p{max-width:none}
.iw-room .iw-rgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:320px 320px;gap:4px;list-style:none;padding:0}
.iw-room .iw-rgrid>li:first-child{grid-column:span 2;grid-row:span 2}

/* 10 Members */
.iw-members blockquote{margin:28px 0 0}
.iw-members .iw-lead{font-size:96px;line-height:.9}
.iw-members footer{margin-top:24px;display:flex;gap:14px;align-items:center;font:700 16px/1.3 var(--site-font-body)}
.iw-members .iw-mgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:40px;margin-top:72px}
.iw-members .iw-mgrid blockquote{margin:0;border-top:2px solid var(--fgc);padding-top:20px}
.iw-members .iw-mgrid p{font:600 24px/1.4 var(--site-font-body)}
.iw-members .iw-mgrid footer{margin-top:14px;font:700 15px/1.3 var(--site-font-body);display:block}

/* 11 Find us */
.iw-visit .iw-vgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:64px;align-items:start}
.iw-visit .iw-vside{display:flex;flex-direction:column;gap:22px}
.iw-visit .iw-addr{font-size:19px;white-space:pre-line}
.iw-visit table{border-collapse:collapse;width:100%;font-size:16px}
.iw-visit caption{text-align:left;padding-bottom:10px}
.iw-visit td{padding:10px 12px;border-top:1px solid var(--iw-line)}
.iw-visit td+td{text-align:right}
.iw-visit tr[aria-current]{background:var(--iw-chalk);color:var(--iw-ink);font-weight:800}
.iw-visit .iw-vgo{display:flex;gap:10px;flex-wrap:wrap}
.iw-visit .iw-map{height:560px;background:var(--iw-surface);background-image:linear-gradient(color-mix(in srgb,var(--iw-chalk) 10%,var(--iw-surface)) 2px,transparent 2px),linear-gradient(90deg,color-mix(in srgb,var(--iw-chalk) 10%,var(--iw-surface)) 2px,transparent 2px);background-size:64px 64px;display:flex;align-items:center;justify-content:center}
.iw-visit .iw-road1{position:absolute;left:0;right:0;top:46%;height:18px;background:color-mix(in srgb,var(--iw-chalk) 14%,var(--iw-surface))}
.iw-visit .iw-road2{position:absolute;top:0;bottom:0;left:58%;width:14px;background:color-mix(in srgb,var(--iw-chalk) 14%,var(--iw-surface))}
.iw-visit .iw-pin{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px}
.iw-visit .iw-pin>span:first-child{width:56px;height:56px;background:var(--iw-chalk);color:var(--iw-ink);display:flex;align-items:center;justify-content:center}
.iw-visit .iw-pin .lb{background:var(--iw-ink);color:var(--iw-chalk);padding:6px 8px}
.iw-visit .iw-map .iw-go{position:absolute;left:14px;bottom:14px;font-size:13px;font-weight:600;background:var(--iw-ink);color:var(--iw-chalk);padding:6px 8px}

/* 12 Questions */
.iw-faq .iw-fgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:64px}
.iw-faq .iw-flist{border-top:2px solid var(--fgc)}
.iw-faq details{border-bottom:2px solid var(--fgc)}
.iw-faq summary{list-style:none;width:100%;min-height:72px;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:18px 0;font:800 24px/1.2 var(--site-font-body);text-transform:uppercase;letter-spacing:.01em;cursor:pointer}
.iw-faq summary::-webkit-details-marker{display:none}
.iw-faq summary:hover{padding-left:8px}
.iw-faq summary svg{flex:none}
.iw-faq details[open] summary svg{scale:1 -1}
.iw-faq details p{font-size:19px;padding:0 0 24px;max-width:720px}
.iw-faq .iw-ask{margin-top:28px;font-size:17px}

/* 13 Closing */
.iw.iw-close{height:720px;overflow:hidden;background:var(--iw-ink);color:var(--iw-chalk)}
.iw-close .iw-close-img{position:absolute;inset:0;object-position:40% 55%}
.iw-close .iw-wash{position:absolute;inset:0;background:linear-gradient(180deg,color-mix(in srgb,var(--iw-ink) 45%,transparent) 0%,color-mix(in srgb,var(--iw-ink) 88%,transparent) 75%)}
.iw-close .iw-close-body{position:absolute;left:64px;right:64px;bottom:80px;display:flex;flex-direction:column;gap:28px}
.iw-close h2{font-size:200px}
.iw-close .iw-close-line{font-size:20px;max-width:560px}
.iw-close .iw-close-go{display:flex;gap:12px}
.iw-close .iw-btn{min-height:60px;padding:0 32px}

/* Motion: the board's, only for a visitor who has not asked for less,
   and never hiding anything: entrances move, nothing fades or waits for
   a scroll. */
@keyframes iw-rise{from{transform:translateY(.35em)}}
@keyframes iw-lift{from{transform:translateY(8px)}}
@media (prefers-reduced-motion: no-preference){
${stripSlide("iw")}
.iw-strip-run::after{content:"";position:absolute;right:-7px;top:50%;width:14px;height:14px;margin-top:-7px;background:var(--iw-chalk)}
.iw .iw-w{animation:iw-rise ${M.ceiling}ms cubic-bezier(.2,.8,.2,1) both}
.iw .iw-fd{animation:iw-lift ${M.ceiling}ms .2s ease-out both}
.iw .iw-btn{transition:background-color .18s,color .18s,transform .12s,box-shadow .18s}
.iw .iw-btn:active{transform:scale(.98)}
.iw .iw-ul{transition:background-size ${M.slow}ms ease}
.iw .iw-card{transition:transform .18s,box-shadow .18s}
.iw .iw-card:hover{transform:translate(-4px,-4px)}
.iw .iw-tile .iw-go{transition:background-color .2s,color .2s,padding .2s}
.iw .iw-tile img,.iw .iw-pic img{transition:transform ${M.ceiling}ms cubic-bezier(.2,.7,.2,1)}
.iw .iw-tile:hover img,.iw .iw-pic:hover img{transform:scale(1.04)}
.iw .iw-chip{transition:background-color .15s,color .15s}
.iw-tt .iw-row{transition:background-color .15s}
.iw-coaches .iw-cn .nm{transition:color .2s}
.iw-faq summary{transition:padding .15s}
.iw-faq summary svg{transition:scale ${M.slow}ms ease}
}

${PHONE}{
.iw.iw-pad{padding:64px 20px}
.iw .iw-head{flex-direction:column;align-items:flex-start;gap:14px;margin-bottom:28px}
/* A merchant's long word wraps in any heading: the page never slides sideways. */
.iw h2{max-width:100%;overflow-wrap:anywhere;hyphens:auto}
.iw .iw-h2{font-size:min(64px,16vw)}
.iw .iw-head p{font-size:16px}

.iw.iw-hero{height:auto;min-height:760px;display:flex;align-items:flex-end}
.iw-hero .iw-hero-img{object-position:62% 50%}
.iw-hero .iw-wash1{background:linear-gradient(180deg,color-mix(in srgb,var(--iw-ink) 55%,transparent) 0%,color-mix(in srgb,var(--iw-ink) 20%,transparent) 30%,color-mix(in srgb,var(--iw-ink) 75%,transparent) 58%,color-mix(in srgb,var(--iw-ink) 96%,transparent) 100%)}
.iw-hero .iw-wash2{display:none}
.iw-hero .iw-hero-body{position:relative;inset:auto;flex:1;min-width:0;padding:96px 20px 28px;gap:18px;max-width:none}
.iw-hero h1{font-size:min(112px,28vw);margin-left:0}
/* A long headline or word is set smaller and wraps, and the opening grows: never cut off. */
.iw-hero .iw-w{max-width:100%;overflow-wrap:anywhere}
.iw-hero .iw-w[data-len=m]{font-size:min(80px,20vw)}
.iw-hero .iw-w[data-len=l]{font-size:min(56px,14.4vw)}
.iw-hero .iw-hero-line{font-size:17px;max-width:330px}
.iw-hero .iw-hero-go{flex-direction:column;align-items:stretch;gap:10px}
.iw-hero .iw-hero-go .iw-btn{width:100%;min-height:52px;padding:0 24px;font-size:15px}
.iw-hero .iw-next{display:none}
.iw-hero .iw-next-phone{display:flex;min-height:44px;margin:-13px 0;font:600 14px/1.3 var(--site-font-body);gap:8px;align-items:center;color:inherit;text-decoration:none}
.iw.iw-foot{padding:56px 20px calc(120px + env(safe-area-inset-bottom))}
.iw-foot .iw-foot-grid{display:flex;flex-direction:column;gap:32px}
.iw-foot .iw-foot-lead .d{font-size:72px}
.iw-foot li a{min-height:44px;margin:-4px 0}
.iw-strip{display:none}

.iw-first .iw-grid{grid-template-columns:1fr;gap:24px}
.iw-first h2{font-size:96px;margin-top:24px}
.iw-first .iw-side{gap:24px;padding-bottom:0}
.iw-first .iw-side>p{font-size:18px;line-height:1.5}
.iw-first ul{gap:12px;font-size:17px}
.iw-first li{border-top:0;padding-top:0;align-items:flex-start;gap:10px}
.iw-first li svg{width:20px;height:20px}
.iw-first .iw-btn{width:100%;min-height:52px;padding:0 24px;font-size:15px}
.iw-first .lb{display:block}
.iw-first .iw-side>div{display:flex}

.iw-classes .iw-head{margin-bottom:36px}
.iw-classes .iw-head p{font-size:17px}
.iw-classes .iw-tiles{grid-template-columns:1fr}
.iw-classes .iw-tile{height:220px}
.iw-classes .iw-tile-words{left:18px;right:18px;bottom:18px;gap:8px}
.iw-classes .iw-tile-words .d{font-size:56px}
.iw-classes .iw-tile-line{font-size:15px;line-height:1.5}
.iw-classes .iw-go{display:none}

.iw-tt .iw-head{margin-bottom:28px}
.iw-tt .iw-days{display:flex;gap:4px;overflow-x:auto;margin-right:-20px;padding:2px 20px 6px 2px}
.iw-tt .iw-day{flex:none;width:58px;height:64px;flex-direction:column;gap:2px;font-size:11px;letter-spacing:.12em}
.iw-tt .iw-day .d{font-size:28px}
.iw-tt .iw-filters{flex-wrap:nowrap;overflow-x:auto;margin-top:14px;margin-right:-20px;padding:2px 20px 6px 2px}
.iw-tt .iw-rows{margin-top:16px}
.iw-tt .iw-row{display:flex;flex-direction:column;align-items:stretch;gap:12px;padding:20px 0}
.iw-tt .iw-rowtop{display:flex;gap:16px;align-items:flex-start}
.iw-tt .iw-t{font-size:52px;flex:none;width:118px}
.iw-tt .iw-t small{font-size:20px;margin-left:3px}
.iw-tt .iw-what{gap:4px;padding-top:2px}
.iw-tt h3{font-size:19px;line-height:1.15}
.iw-tt .iw-what .mk{font-size:14px}
.iw-tt .iw-coach{display:none}
.iw-tt .iw-coach-phone{display:flex;gap:8px;align-items:center;font-size:14px;font-weight:600}
.iw-tt .iw-coach-phone .iw-face{width:26px;height:26px;font-size:14px}
.iw-tt .iw-state{flex-direction:row;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.iw-tt .iw-act .iw-btn{width:100%;min-width:0}
.iw-tt .iw-wait-line{display:none}
.iw-tt .iw-phone-only{display:block;font:600 14px/1.3 var(--site-font-body)}
.iw-tt .iw-desk-tag{display:none}
.iw-tt .iw-phone-only-tag{display:contents}

.iw-batches .iw-head{margin-bottom:28px}
.iw-batches .iw-cards{grid-template-columns:1fr;gap:12px}
.iw-batches .iw-bcard{padding:22px;gap:16px}
.iw-batches .iw-btime{font-size:72px}
.iw-batches h3{font-size:20px}

.iw-plans .iw-head{margin-bottom:28px}
.iw-plans .iw-pcards{grid-template-columns:1fr;gap:14px}
.iw-plans .iw-pcard{padding:24px}
.iw-plans .iw-pcard+.iw-pcard{border-left:2px solid var(--fgc)}
.iw-plans .iw-pcard.iw-hi{margin:0}
.iw-plans .iw-pcard h3{font-size:56px}
.iw-plans .iw-price .d{font-size:44px}
.iw-plans.iw-after-plans{padding-top:28px}
.iw-plans.iw-has-packs{padding-bottom:0}
.iw-plans .iw-packs{display:flex;flex-direction:column}
.iw-plans .iw-packs-head{padding:20px}
.iw-plans .iw-packs-head .d{font-size:44px}
.iw-plans .iw-pack{padding:18px;flex-direction:row;justify-content:space-between;align-items:center;gap:12px;border-left:0;border-top:2px solid var(--fgc)}
.iw-plans .iw-pack .d{font-size:36px}
.iw-plans .iw-pack .iw-btn{align-self:center;white-space:normal;text-align:center;flex:none;max-width:52%}
.iw-plans .iw-pack>div{min-width:0}

.iw-coaches .iw-lbhead{margin-bottom:28px}
.iw-coaches .iw-cgrid{display:block}
.iw-coaches .iw-panel{display:none}
.iw-coaches .iw-phone-pic{display:block;height:420px;position:relative;overflow:hidden;background:var(--iw-surface);margin-bottom:8px}
.iw-coaches .iw-phone-pic img{object-position:50% 25%}
.iw-coaches .iw-phone-pic .lb{position:absolute;left:18px;bottom:16px;color:var(--iw-chalk)}
.iw-coaches .iw-cn{gap:14px;padding:16px 0}
.iw-coaches .iw-cn .nm{font-size:40px}
.iw-coaches .iw-cn-img,.iw-coaches .iw-cn-blank{width:56px;height:56px}
.iw-coaches .iw-cn-words{gap:4px}
.iw-coaches .iw-cn-words>span:last-child{font-size:14px}

.iw-numbers.iw-pad{padding:56px 20px}
.iw-numbers .iw-ngrid{grid-template-columns:repeat(2,minmax(0,1fr))}
.iw-numbers .iw-n{padding:22px 14px}
.iw-numbers .iw-n:nth-child(odd){border-left:0}
.iw-numbers .iw-n:nth-child(n+3){border-top:2px solid var(--fgc)}
.iw-numbers .iw-n .d{font-size:80px}
.iw-numbers .iw-n>span:last-child{font-size:14px}

.iw-room .iw-head{flex-direction:row;align-items:flex-end;margin-bottom:24px}
.iw-room .iw-head p{display:none}
.iw-room .iw-rgrid{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none}
.iw-room .iw-rgrid>li{height:170px}
.iw-room .iw-rgrid>li:first-child{height:240px;grid-row:auto}

.iw-members blockquote{margin-top:20px}
.iw-members .iw-lead{font-size:48px}
.iw-members .iw-mgrid{grid-template-columns:1fr;gap:20px;margin-top:40px}
.iw-members .iw-mgrid p{font-size:20px}

.iw-visit .iw-vgrid{grid-template-columns:1fr;gap:28px}
.iw-visit .iw-addr{font-size:17px}
.iw-visit .iw-vgo{flex-direction:column}
.iw-visit .iw-map{height:280px}

.iw-faq .iw-fgrid{grid-template-columns:1fr;gap:28px}
.iw-faq summary{font-size:19px}
.iw-faq details p{font-size:17px}

.iw.iw-close{height:560px}
.iw-close .iw-close-body{left:20px;right:20px;bottom:40px;gap:20px}
.iw-close h2{font-size:92px}
.iw-close .iw-close-line{font-size:17px}
.iw-close .iw-close-go{flex-direction:column}
}
@media (min-width: 1024px) and (max-width: 1279.98px){
.iw-tt .iw-row{grid-template-columns:150px minmax(0,1fr) 180px 200px 170px;gap:16px}
.iw-tt .iw-t{font-size:64px}
.iw-tt .iw-act .iw-btn{min-width:0;width:100%}
.iw-hero h1{font-size:150px}
.iw-first h2{font-size:150px}
.iw-close h2{font-size:150px}
.iw-numbers .iw-n .d{font-size:130px}
.iw-coaches .iw-cn .nm{font-size:72px}
}
`;

/**
 * The sheet, every selector led by \`.iw.iw\` (a section's own class, twice):
 * it outranks the look's dress rules for the house blocks
 * (\`:root [data-site-section] h2\`), which it replaces here.
 */
export const IRONWORKS_CSS = RULES.replace(/\.iw(?![-\w])/g, ".iw.iw").replace(
    /(^|[\n},])(\s*)\.iw-/g,
    "$1$2.iw.iw.iw-",
);
