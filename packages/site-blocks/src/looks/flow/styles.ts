import { bareOverPhoto } from "../ironworks/styles";

/**
 * Flow's own sheet (DEC-317, owner 22 Dec 2026: "match the designs with
 * the built ones"): the board's CSS (`FD-VT-Flow-Desk/Phone.dc.html`)
 * ported rule for rule, scoped to the look's sections (`.fl`).
 *
 * COLOURS ARE THE BUSINESS'S, NEVER FIXED. The board's bone, ink, clay,
 * muted and line are the palette's page ground, text, accent, muted and
 * border, taken once at the root (`flowRoot`) before a band flips
 * `--site-*` inside a section. The board's four other colours are mixed
 * from those: its sand band (bone toward the line), its pale clay for
 * italics on ink, its soft bone for small words on ink, and the map's
 * green. Each section sits on the ground its board gives it (bone, sand,
 * ink or clay), whatever its place on the page.
 *
 * The desk board is 1440 wide and the phone board 390: below 1024px the
 * phone's sizes and stacking apply. Motion follows the board's moves on
 * the gym looks' own scale (`--site-motion-*`, DEC-317: 480ms at most, so
 * the board's twelve-second drift over the hero is a short settle), only
 * under `prefers-reduced-motion: no-preference`, and never hides content:
 * an entrance moves or scales (no fade, nothing waits for a scroll, no
 * number counts up).
 */

/** Written at the root, where `--site-*` are the palette's own. */
export function flowRoot(at: string): string {
    return `
            ${at} {
                --fl-paper: hsl(var(--site-bg));
                --fl-ink: hsl(var(--site-fg));
                --fl-clay: hsl(var(--site-accent));
                --fl-clay-fg: hsl(var(--site-accent-fg));
                --fl-mut: hsl(var(--site-muted));
                --fl-line: hsl(var(--site-border));
                --fl-dline: hsl(var(--site-body));
                --fl-card: hsl(var(--site-surface));
                --fl-sand: color-mix(in srgb, var(--fl-paper) 72%, var(--fl-line));
                --fl-tint: color-mix(in oklab, var(--fl-clay) 28%, var(--fl-paper));
                --fl-dmut: color-mix(in srgb, var(--fl-paper) 84%, var(--fl-ink));
                --fl-park: var(--fl-sand);
                --fl-fline: color-mix(in srgb, var(--fl-ink) 79%, var(--fl-dmut));
            }
            @supports (color: oklch(from red l c h)) {
                ${at} {
                    --fl-tint: oklch(from var(--fl-clay) 0.864 calc(c * 0.45) calc(h + 16));
                    --fl-park: oklch(from var(--fl-line) l calc(c * 1.2) calc(h + 52));
                }
            }`;
}

const PHONE = "@media (max-width: 1023.98px)";

/**
 * The house header and footer (menu sheet, account, bag kept) in the
 * board's dress: over the photo with no wash; the name in the italic
 * serif with its line under it; the menu in the body face; the main
 * button the clay pill. The footer's name as the board's.
 */
export function flowChrome(at: string): string {
    const h = `${at} [data-site-header]`;
    const f = `${at} [data-site-footer]`;
    const m = `${at} [data-site-menu-panel]`;
    return `${bareOverPhoto(h, "0")}
            ${h}[data-site-header-layout="overPhoto"] > div {
                --site-fg: var(--site-band-paper);
                --site-body: var(--site-band-paper);
                --site-border: var(--site-band-paper);
                --site-surface: var(--site-band-ink);
                max-width: none;
            }
            ${h} > div {
                padding: 14px 16px 14px 20px;
            }
            ${h} [aria-label$=", home"] {
                justify-content: flex-start;
            }
            ${h} [data-site-wordmark] {
                font-size: 26px;
                font-weight: 300;
                letter-spacing: -0.025em;
                line-height: 1;
            }
            ${h} [data-site-wordmark-tag] {
                display: block;
                margin-top: 4px;
                font: 600 10px var(--site-font-body);
                letter-spacing: 0.2em;
                text-transform: uppercase;
            }
            ${h} nav a {
                font-size: 16px !important;
                font-weight: 500 !important;
            }
            ${h} [data-site-header-action] {
                height: auto;
                min-height: 48px;
                padding: 0 24px;
                border: 0;
                border-radius: 999px;
                background: var(--fl-clay);
                color: var(--fl-clay-fg);
                font: 600 16px/1 var(--site-font-body);
                letter-spacing: 0.01em;
            }
            ${h} [data-site-header-action]:hover {
                background: color-mix(in srgb, var(--fl-clay) 83%, var(--fl-ink));
            }
            ${h} [data-site-menu-button] {
                width: 44px;
                height: 44px;
                border-radius: 50%;
                background: transparent;
                color: hsl(var(--site-fg));
                border: 1.5px solid color-mix(in srgb, hsl(var(--site-fg)) 70%, transparent);
            }
            /* Sign in stays in the row on a phone, as the board draws it;
               the house keeps it in the menu there. */
            ${h} [class*="[&>*]:hidden"] > * {
                display: inline-flex;
                align-items: center;
                height: auto;
                min-height: 44px;
                padding: 0 10px;
                border-radius: 0;
                font-size: 15px;
                font-weight: 600;
            }
            /* The board's three-line menu mark, not the frame's two. */
            ${h} [data-site-menu-button] svg {
                display: none;
            }
            ${h} [data-site-menu-button]::before {
                content: "";
                width: 13.5px;
                height: 1.5px;
                border-radius: 1px;
                background: currentColor;
                box-shadow: 0 -4.2px 0 currentColor, 0 4.2px 0 currentColor;
            }
            @media (min-width: 1024px) {
                ${h} > div {
                    padding: 28px max(64px, calc(50% - 656px));
                }
                ${h} [class*="[&>*]:hidden"] > * {
                    min-height: 0;
                    padding: 12px 0 6px;
                    margin-right: 6px;
                    font-size: 16px;
                }
                ${h} [data-site-wordmark] {
                    font-size: 34px;
                }
                ${h} [data-site-wordmark-tag] {
                    margin-top: 6px;
                    font-size: 11px;
                }
                ${h} nav {
                    gap: 34px;
                }
                ${h} > div > div:has(> nav) {
                    justify-content: center;
                }
            }
            /* The phone menu as the board draws it: the ink ground, the
               name left and Close right, the pages set large in the serif
               over hairlines, the clay pill at the foot. The house's facts
               and Sign in stay, between the two. */
            ${m} {
                --site-bg: var(--site-band-ink);
                --site-fg: var(--site-band-paper);
                --site-body: var(--site-band-paper);
                --site-muted: var(--site-band-paper);
                background: var(--fl-ink);
                color: var(--fl-paper);
            }
            ${m} > div:first-child {
                flex-direction: row-reverse;
                padding: 16px 14px 0 20px;
            }
            ${m} > div:first-child > span {
                display: none;
            }
            ${m} > div:first-child > a {
                font: 300 italic 26px/1 var(--site-font-heading);
                letter-spacing: -0.025em;
            }
            ${m} > nav {
                margin-top: 36px;
                padding: 0 20px;
                border-top: 0;
            }
            ${m} > nav > a {
                min-height: 64px;
                border-color: var(--fl-fline);
                font: 300 36px/1 var(--site-font-heading);
                letter-spacing: -0.025em;
            }
            ${m} > nav > a svg {
                width: 22px;
                height: 22px;
            }
            ${m} > div {
                padding-inline: 20px;
            }
            ${m} > div:last-child > a {
                height: auto;
                min-height: 52px;
                border: 0;
                border-radius: 999px;
                background: var(--fl-clay);
                color: var(--fl-clay-fg);
                font: 600 16px/1 var(--site-font-body);
                letter-spacing: 0.01em;
            }
            /* The house's sheets, as the board draws a sheet: its corners
               and its title's size (the look's own round and its section
               heading are far too big for one). */
            ${at} [role="dialog"][aria-modal="true"].bottom-0 {
                border-radius: 28px 28px 0 0;
            }
            ${at} [data-site-section] [role="dialog"] h2 {
                font-size: 40px;
                line-height: 1.05;
                letter-spacing: -0.025em;
            }
            ${f} {
                padding: 48px 20px calc(120px + env(safe-area-inset-bottom));
                background: var(--fl-ink);
                color: var(--fl-paper);
                font: 400 16px/1.55 var(--site-font-body);
            }
            ${f} p, ${f} address, ${f} h2, ${f} ul {
                margin: 0;
                padding: 0;
                font-style: normal;
                list-style: none;
            }
            ${f} .fl-foot-top {
                display: flex;
                flex-direction: column;
                gap: 32px;
            }
            ${f} .fl-foot-name {
                font: 300 italic 40px/1 var(--site-font-heading);
                letter-spacing: -0.025em;
            }
            ${f} [data-site-wordmark-tag] {
                display: none;
            }
            ${f} .fl-foot-line {
                margin-top: 10px;
                color: var(--fl-dmut);
            }
            ${f} .fl-foot-cols {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, auto));
                gap: 28px 24px;
                scroll-margin-top: 24px;
            }
            ${f} .fl-foot-h {
                font: 600 12px var(--site-font-body);
                letter-spacing: 0.16em;
                text-transform: uppercase;
                color: var(--fl-dmut);
            }
            ${f} .fl-foot-h + * {
                margin-top: 10px;
                line-height: 1.9;
            }
            ${f} .fl-foot-cols span, ${f} .fl-foot-list li {
                display: block;
            }
            ${f} .fl-foot-a {
                color: inherit;
                text-decoration: none;
                background-image: linear-gradient(currentColor, currentColor);
                background-repeat: no-repeat;
                background-position: 0 100%;
                background-size: 0 1.5px;
            }
            ${f} .fl-foot-a:hover {
                background-size: 100% 1.5px;
            }
            ${f} .fl-foot-a:focus-visible, ${f} button:focus-visible {
                outline: 2px solid var(--fl-paper);
                outline-offset: 3px;
            }
            ${f} .fl-foot-end {
                display: flex;
                flex-wrap: wrap;
                gap: 4px 20px;
                margin-top: 40px;
                padding-top: 20px;
                border-top: 1px solid var(--fl-fline);
                font-size: 14px;
                color: var(--fl-dmut);
            }
            ${f} .fl-foot-owner {
                margin-top: 8px;
                font-size: 13px;
            }
            @media (min-width: 1024px) {
                ${f} {
                    padding: 72px max(64px, calc(50% - 656px)) 48px;
                    font-size: 17px;
                }
                ${f} .fl-foot-top {
                    flex-direction: row;
                    justify-content: space-between;
                    gap: 64px;
                }
                ${f} .fl-foot-name {
                    font-size: 56px;
                }
                ${f} .fl-foot-cols {
                    grid-template-columns: repeat(4, minmax(0, auto));
                    gap: 64px;
                }
                ${f} .fl-foot-end {
                    margin-top: 64px;
                }
            }`;
}

const RULES = `
.fl{
  position:relative;box-sizing:border-box;background:var(--fl-paper);color:var(--fl-ink);
  font:400 17px/1.55 var(--site-font-body);text-align:left;
}
.fl *,.fl *::before,.fl *::after{box-sizing:border-box;text-wrap:wrap}
.fl :is(h1,h2,h3,p,ul,ol,blockquote,figure):not(:where(.fl-house *,[role=dialog] *)){margin:0;padding:0}
.fl :is(ul,ol):not(:where(.fl-house *,[role=dialog] *)){list-style:none}
.fl :is(h1,h2,h3):not(:where(.fl-house *,[role=dialog] *)){color:inherit;font-size:inherit;font-weight:inherit;letter-spacing:inherit;line-height:inherit;text-transform:none}
.fl a:not(:where(.fl-house *,[role=dialog] *)){color:inherit;text-decoration:none}
.fl button:not(:where(.fl-house *,[role=dialog] *)){font:inherit;margin:0}
.fl .fl-house{margin-bottom:24px}
.fl .fl-house:empty{display:none}
.fl.fl-s,.fl.fl-pad{padding:128px max(64px,calc(50% - 656px))}
.fl.fl-sand{background:var(--fl-sand)}
.fl.fl-dark{background:var(--fl-ink);color:var(--fl-paper)}
.fl.fl-clay{background:var(--fl-clay);color:var(--fl-clay-fg)}
.fl .fr{font-family:var(--site-font-heading);font-optical-sizing:auto;font-weight:300;letter-spacing:-.025em}
.fl .fl-i{font-style:italic}
.fl :is(h1,h2,h3).fl-h2{font-family:var(--site-font-heading);font-weight:300;font-size:min(96px,6.67vw);line-height:.98;letter-spacing:-.03em;text-wrap:balance;white-space:pre-line}
.fl .fl-hd .fl-h2{margin-top:14px}
.fl em[data-site-em]{font-style:italic;font-weight:300;color:var(--fl-clay)}
.fl.fl-dark em[data-site-em],.fl.fl-hero em[data-site-em],.fl.fl-close em[data-site-em]{color:var(--fl-tint)}
.fl .lb{font:600 12px/1.2 var(--site-font-body);letter-spacing:.16em;text-transform:uppercase;color:var(--fl-mut)}
.fl.fl-dark .lb{color:var(--fl-dmut)}
.fl .mut{color:var(--fl-mut)}
.fl .fl-btn,.fl .fl-btn2{white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:56px;border-radius:999px;font:600 16px/1 var(--site-font-body);cursor:pointer;text-decoration:none}
.fl .fl-btn{padding:0 30px;background:var(--fl-clay);color:var(--fl-clay-fg);letter-spacing:.01em;border:0}
.fl .fl-btn2{padding:0 28px;background:transparent;color:var(--fl-ink);border:1.5px solid var(--fl-ink)}
.fl .fl-btn2.fl-on-dark,.fl.fl-dark .fl-btn2{color:var(--fl-paper);border-color:var(--fl-paper)}
.fl .fl-btn:hover{background:color-mix(in srgb,var(--fl-clay) 83%,var(--fl-ink))}
.fl .fl-btn2:hover{background:var(--fl-ink);color:var(--fl-paper);border-color:var(--fl-ink)}
.fl .fl-btn2.fl-on-dark:hover,.fl.fl-dark .fl-btn2:hover{background:var(--fl-paper);color:var(--fl-ink);border-color:var(--fl-paper)}
.fl :is(.fl-btn,.fl-btn2):disabled{background:transparent;color:var(--fl-mut);border:1.5px solid var(--fl-mut);cursor:not-allowed}
.fl :is(a,button,summary):focus-visible{outline:3px solid var(--fl-clay);outline-offset:3px}
.fl.fl-dark :is(a,button):focus-visible,.fl.fl-hero :is(a,button):focus-visible,.fl.fl-close :is(a,button):focus-visible,.fl.fl-clay :is(a,button):focus-visible{outline-color:var(--fl-paper)}
.fl .fl-arch{display:block;width:100%;object-fit:cover;border-radius:999px 999px 6px 6px}
.fl .fl-blank{background:color-mix(in srgb,var(--fl-line) 60%,var(--fl-paper))}
.fl .fl-cover{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover}
.fl .fl-tag{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:var(--fl-sand);color:var(--fl-ink);font:600 13px/1.2 var(--site-font-body);white-space:nowrap}
.fl .fl-tag svg{color:var(--fl-clay)}
.fl .fl-price{font-family:var(--site-font-heading);font-weight:300;letter-spacing:-.02em}
.fl .fl-ul{background-image:linear-gradient(currentColor,currentColor);background-repeat:no-repeat;background-position:0 100%;background-size:0 1.5px}
.fl .fl-ul:hover{background-size:100% 1.5px}
.fl .fl-more{display:inline-flex;align-items:center;gap:8px;font-weight:600;min-height:44px;padding:12px 0 6px;margin:-2px 0;align-self:flex-start}
.fl .fl-tile{display:block;position:relative;cursor:pointer;background:none;border:0;padding:0;text-align:left;color:inherit;font:inherit;width:100%}
.fl .fl-zm{overflow:hidden;position:relative;border-radius:999px 999px 6px 6px}
.fl .fl-rvl{position:absolute;left:0;right:0;bottom:16px;display:flex;justify-content:center;pointer-events:none}
.fl .fl-rvl>span{display:inline-flex;align-items:center;gap:8px;background:var(--fl-paper);color:var(--fl-ink);border-radius:999px;padding:10px 16px;font-weight:600;font-size:14px;line-height:1.55;white-space:nowrap}
.fl .fl-head{display:flex;justify-content:space-between;align-items:flex-end;gap:40px;margin-bottom:64px}
.fl .fl-note{font-size:19px;color:var(--fl-mut);max-width:60ch}
.fl.fl-dark .fl-note{color:var(--fl-dmut)}
.fl :is(.fl-chip,.fl-fchip){min-height:44px;padding:0 14px;border-radius:999px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:600 13px var(--site-font-body);cursor:pointer;white-space:nowrap;border:1.5px solid var(--fl-line);background:transparent;color:var(--fl-ink)}
.fl :is(.fl-chip,.fl-fchip):is([aria-pressed=true],[aria-selected=true]){border-color:var(--fl-ink);background:var(--fl-ink);color:var(--fl-paper)}
@media (hover:hover){
.fl .fl-rvl{display:none}
.fl .fl-tile:hover .fl-rvl,.fl .fl-tile:focus-visible .fl-rvl{display:flex}
.fl .fl-row:hover{background:color-mix(in srgb,var(--fl-paper) 80%,var(--fl-line))}
}

.fl.fl-hero{height:900px;color:var(--fl-paper);background:var(--fl-ink);overflow:hidden}
.fl-hero .fl-cover{object-position:center 45%}
.fl-hero .fl-wash{position:absolute;inset:0;background:linear-gradient(to top,color-mix(in srgb,var(--fl-ink) 86%,transparent) 0%,color-mix(in srgb,var(--fl-ink) 64%,transparent) 42%,color-mix(in srgb,var(--fl-ink) 12%,transparent) 70%,color-mix(in srgb,var(--fl-ink) 45%,transparent) 100%)}
.fl.fl-strip{background:var(--fl-clay);color:var(--fl-clay-fg);padding:26px max(64px,calc(50% - 656px));display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-family:var(--site-font-heading);font-style:italic;font-weight:300;font-size:min(40px,2.78vw);line-height:1.1;letter-spacing:-.02em}

.fl-hero .fl-hero-body{position:absolute;left:max(64px,calc(50% - 656px));right:max(64px,calc(50% - 656px));bottom:72px;display:grid;grid-template-columns:minmax(0,1fr) 400px;grid-template-rows:auto 1fr auto auto 44px;gap:22px 48px}
.fl-hero .fl-hero-body>.lb{grid-area:1/1;margin-bottom:4px;font:600 12px var(--site-font-body);letter-spacing:.18em;color:inherit}
.fl-hero :is(h1,h2){grid-area:2/1/6/2;align-self:end;font-size:min(176px,12.23vw);line-height:.9;letter-spacing:-.04em;white-space:pre-line}
.fl-hero .fl-hero-line{grid-area:3/2;font-size:19px;line-height:1.5}
.fl-hero .fl-hero-go{grid-area:4/2;display:flex;gap:12px;flex-wrap:wrap}
.fl-hero .fl-btn.fl-bo{color:var(--fl-paper);border-color:var(--fl-paper)}
.fl-hero .fl-btn.fl-bo:hover{background:var(--fl-paper);color:var(--fl-ink)}
.fl-hero .fl-next{position:absolute;left:calc(100% - max(64px,calc(50% - 656px)) - 400px);bottom:72px;display:flex;align-items:center;gap:8px;font:400 14px var(--site-font-body);color:var(--fl-paper);background:color-mix(in srgb,var(--fl-paper) 14%,transparent);border:1px solid color-mix(in srgb,var(--fl-paper) 35%,transparent);border-radius:999px;padding:0 14px;min-height:44px}
.fl-strip .d{letter-spacing:inherit}
.fl.fl-strip .fl-strip-run{display:contents}
.fl.fl-strip .fl-strip-run[aria-hidden]{display:none}
.fl-strip a{color:inherit;text-decoration:none}
.fl-strip a:focus-visible{outline:2px solid currentColor;outline-offset:4px}
.fl-strip i::before{content:"·"}

.fl-tt .fl-in{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:40px}
.fl-tt .fl-in>*{grid-column:1/3}
.fl-tt .fl-in>.fl-rnd{grid-column:1}
.fl-tt .fl-in>.fl-head{grid-column:1;margin-bottom:28px;flex-direction:column;align-items:flex-start;gap:14px}
.fl-tt .fl-head .mk{max-width:520px}
.fl-tt .fl-in>.fl-days{grid-column:2;grid-row:1/3;align-self:end;margin-bottom:28px;display:flex;gap:10px}
.fl-tt .fl-day{min-height:68px;min-width:92px;padding:0 6px}
.fl-tt .fl-day .d{font-size:20px;line-height:1}
.fl-tt .fl-filters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:32px}
.fl-tt .fl-filters .lb{margin-right:6px}
.fl-tt .fl-rows{border-bottom:1px solid var(--fl-line)}
.fl-tt .fl-row{display:grid;grid-template-columns:min(220px,15.28vw) minmax(0,1fr) min(260px,18.06vw) 180px;gap:min(32px,2.23vw);align-items:center;padding:26px 16px;margin:0 -16px;border-top:1px solid var(--fl-line)}
.fl-tt .fl-rowtop{display:contents}
.fl-tt .fl-t{font-size:min(72px,5vw);line-height:.9;font-variant-numeric:tabular-nums}
.fl-tt .fl-t small{font-size:18px;font-family:var(--site-font-body);letter-spacing:0;margin-left:6px}
.fl-tt .fl-what{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;color:var(--fl-mut)}
.fl-tt .fl-what h3{flex:1 1 100%;color:var(--fl-ink);font-family:var(--site-font-heading);font-weight:300;letter-spacing:-.025em;font-size:min(34px,2.37vw);line-height:1.05}
.fl-tt .fl-coach-phone{order:-1;display:inline-flex;align-items:center;gap:8px}
.fl-tt .fl-what h3{order:-2}
.fl-tt .fl-face{width:28px;height:28px;border-radius:50%;background:var(--fl-sand);color:var(--fl-ink);display:flex;align-items:center;justify-content:center;font:600 12px var(--site-font-body)}
.fl-tt .fl-coach,.fl-tt .fl-wait-line,.fl-tt .fl-phone-only,.fl-tt .fl-phone-only-tag,.fl-tt .fl-desk-tag:empty{display:none}
.fl-tt .fl-places{font-weight:600;color:var(--fl-clay)}
.fl-tt .fl-tag-full{padding:0;background:transparent;font:600 17px var(--site-font-body);color:var(--fl-mut)}
.fl-tt .fl-act{justify-self:end}
.fl-tt .fl-act .fl-btn{min-height:48px}
.fl-tt .fl-act .fl-btn svg{display:none}
.fl-tt .fl-act .fl-bo{border-color:var(--fl-clay);color:var(--fl-clay)}
.fl-tt .fl-act .fl-bo:hover{background:var(--fl-clay);color:var(--fl-clay-fg)}
.fl-tt .fl-rows .fl-note{padding:40px 0;border-top:1px solid var(--fl-line);font-family:var(--site-font-heading);font-weight:300;font-size:28px;color:var(--fl-ink)}
.fl-tt .fl-week{margin-top:20px}
.fl-tt .fl-arrowlink{display:inline-flex;align-items:center;gap:8px;min-height:44px;font-weight:600}

.fl.fl-faq{background:var(--fl-sand)}
.fl-faq .fl-fgrid{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,7fr);gap:min(96px,6.67vw)}
.fl-faq .fl-flist{border-bottom:1px solid var(--fl-line)}
.fl-faq details{border-top:1px solid var(--fl-line)}
.fl-faq summary{list-style:none;min-height:92px;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 0;cursor:pointer;font-family:var(--site-font-heading);font-weight:300;letter-spacing:-.025em;font-size:32px;line-height:1.15}
.fl-faq summary::-webkit-details-marker{display:none}
.fl-faq .fl-ring{flex:none;width:44px;height:44px;border-radius:50%;border:1.5px solid var(--fl-ink);display:flex;align-items:center;justify-content:center}
.fl-faq details[open] .fl-ring svg{rotate:180deg}
.fl-faq details p{padding:0 60px 26px 0;max-width:760px;font-size:18px;white-space:pre-line;color:var(--fl-mut)}
.fl-faq .fl-ask{margin-top:22px}
.fl-faq .fl-ask a{font-weight:600;color:var(--fl-clay);display:inline-flex;align-items:center;min-height:44px}

.fl-first .fl-fgrid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:min(96px,6.67vw);align-items:center}
.fl-first .fl-fgrid.fl-nopic{grid-template-columns:minmax(0,1fr);max-width:760px}
.fl-first .fl-arch{height:700px}
.fl-first .fl-fside{display:flex;flex-direction:column;gap:30px}
.fl-first .fl-lede{font-size:20px;max-width:520px}
.fl-first li{display:grid;grid-template-columns:60px 1fr;gap:12px;padding:20px 0;border-top:1px solid var(--fl-line)}
.fl-first li>.fr{font-size:44px;line-height:1;color:var(--fl-clay)}
.fl-first .fl-st{font-weight:600;font-size:19px}
.fl-first .fl-st+p{margin-top:2px}
.fl-first .fl-fgo{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.fl-first .fl-fgo span{font-size:14px}

.fl-classes .fl-tiles{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:28px}
.fl-classes .fl-tile{display:flex;flex-direction:column;gap:14px;border-radius:999px 999px 8px 8px}
.fl-classes .fl-arch{height:440px}
.fl-classes h3{font-size:min(38px,2.64vw);line-height:1.05}
.fl-classes h3+p{margin-top:6px;font-size:16px}
.fl-classes .fl-nx{margin-top:8px;font-size:14px;font-weight:600;color:var(--fl-clay)}




.fl.fl-plans{background:var(--fl-sand)}
.fl.fl-batches{background:var(--fl-ink);color:var(--fl-paper)}
.fl .fl-rnd{display:block;margin-bottom:14px}
.fl .fl-rnd :is(.fl-rnd-n,i){display:none}
.fl .d{font-family:var(--site-font-heading);font-optical-sizing:auto;font-weight:300;letter-spacing:-.025em}
.fl .mk{color:var(--fl-mut)}
.fl .fl-btn.fl-bo{padding:0 28px;background:transparent;color:var(--fl-ink);border:1.5px solid var(--fl-ink);letter-spacing:0}
.fl .fl-btn.fl-bo:hover{background:var(--fl-ink);color:var(--fl-paper)}
.fl .fl-btn.fl-wide{width:100%}
.fl.fl-bar{position:fixed;display:flex;align-items:center;gap:12px;padding:12px 16px calc(20px + env(safe-area-inset-bottom));background:var(--fl-paper);border-top:1px solid var(--fl-line);box-shadow:0 -8px 24px color-mix(in srgb,var(--fl-ink) 12%,transparent)}
.fl-bar .fl-bar-next{flex:1;min-width:0}
.fl-bar .fl-bar-next .lb{display:block;font:600 15px/1.55 var(--site-font-body);letter-spacing:0;text-transform:none;color:var(--fl-ink)}
.fl-bar .fl-bar-next p{margin:0;font-size:13px;line-height:1.55;color:var(--fl-mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fl-bar .fl-btn{min-height:52px;padding:0 26px;flex:none}
.fl-bar .fl-btn:only-child{flex:1}
.fl-batches .lb{color:var(--fl-dmut)}
.fl-batches em[data-site-em]{color:var(--fl-tint)}
.fl-batches :is(a,button):focus-visible{outline-color:var(--fl-paper)}
.fl-batches .fl-head .mk{max-width:400px;color:var(--fl-dmut)}
.fl-batches .fl-bnote{margin-bottom:24px;color:var(--fl-dmut)}
.fl-batches .fl-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px}
.fl-batches .fl-bcard{height:100%;border:1px solid var(--fl-dline);border-radius:200px 200px 14px 14px;padding:64px min(34px,2.37vw) 32px;display:flex;flex-direction:column;gap:14px;text-align:center;align-items:center}
.fl-batches .fl-bcard>div{display:contents}
.fl-batches .fl-btop .lb{font:600 12px var(--site-font-body);letter-spacing:.16em;color:var(--fl-tint)}
.fl-batches .fl-btop span:last-child:not(.lb){font-weight:600;color:var(--fl-tint);font-size:14px;order:4}
.fl-batches .fl-bcard h3{font-family:var(--site-font-heading);font-weight:300;letter-spacing:-.025em;font-size:min(40px,2.78vw);line-height:1.05;order:1}
.fl-batches .fl-btime{font-size:min(84px,5.84vw);line-height:.9;font-style:italic;order:2}
.fl-batches .fl-bdesc{color:var(--fl-dmut);font-size:15px;order:3}
.fl-batches .fl-bmeta{color:var(--fl-dmut);order:3}
.fl-batches .fl-bmeta span+span::before{content:" · "}
.fl-batches .fl-bcard>.fl-btn{margin-top:6px;order:5}
.fl-batches .fl-one-end{display:none}
.fl-batches .fl-one{order:6;color:inherit;font:inherit;min-height:44px;display:flex;align-items:center;font-weight:600;background-color:transparent;border:0;padding:0;cursor:pointer}

.fl.fl-plans.fl-has-packs{padding-bottom:0}
.fl.fl-packsec.fl-after-plans{padding-top:56px}
.fl-plans .fl-rnd{text-align:center}
.fl-plans .fl-head{flex-direction:column;align-items:center;gap:0;text-align:center}
.fl-plans .fl-head>div{display:contents!important}
.fl-plans .fl-head>.mk{order:1;margin-top:18px;max-width:520px}
.fl-plans .fl-seg-group{order:2;display:inline-flex;gap:4px;padding:4px;border-radius:999px;background:var(--fl-paper);border:1px solid var(--fl-line);margin-top:22px}
.fl-plans .fl-seg{min-height:44px;padding:0 20px;border-radius:999px;border:0;background:transparent;color:var(--fl-ink);font:600 14px var(--site-font-body);cursor:pointer}
.fl-plans .fl-seg[aria-pressed=true]{background:var(--fl-ink);color:var(--fl-paper)}
.fl-plans .fl-pcards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px;align-items:stretch}
.fl-plans .fl-pcard{background:var(--fl-paper);color:var(--fl-ink);border:1px solid var(--fl-line);border-radius:22px;padding:40px min(34px,2.37vw);display:flex;flex-direction:column;position:relative}
.fl-plans .fl-hi{background:var(--fl-ink);color:var(--fl-paper);border-color:var(--fl-ink)}
.fl-plans .fl-pcard>.lb{display:none}
.fl-plans .fl-hi>.lb{display:block;position:absolute;top:-14px;left:34px;background:var(--fl-clay);color:var(--fl-clay-fg);font:600 12px var(--site-font-body);letter-spacing:.12em;padding:7px 12px;border-radius:999px}
.fl-plans .fl-pcard h3{font-size:min(40px,2.78vw);line-height:1.05}
.fl-plans .fl-pline{color:color-mix(in srgb,currentColor 85%,transparent);margin-top:4px}
.fl-plans .fl-price{display:block;margin-top:18px;font-size:min(56px,3.89vw);line-height:1}
.fl-plans .fl-price .d{letter-spacing:-.02em}
.fl-plans .fl-price span+span{font:500 16px var(--site-font-body);letter-spacing:0;margin-left:6px}
.fl-plans .fl-gst{display:block;font-size:14px;margin-top:6px;color:color-mix(in srgb,currentColor 85%,transparent)}
.fl-plans .fl-ticks{border-top:1px solid var(--fl-line);padding-top:12px;margin:18px 0}
.fl-plans .fl-ticks:empty{border:0;padding:0}
.fl-plans .fl-hi .fl-ticks{border-color:var(--fl-dline)}
.fl-plans .fl-ticks li{display:flex;gap:10px;align-items:flex-start;padding:6px 0}
.fl-plans .fl-ticks svg{flex:none;color:var(--fl-clay)}
.fl-plans .fl-hi .fl-ticks svg{color:var(--fl-tint)}
.fl-plans .fl-pcard>.fl-btn{margin-top:auto}
.fl-plans .fl-hi :is(a,button):focus-visible{outline-color:var(--fl-paper)}
.fl-packsec .fl-packs{background:var(--fl-paper);border-radius:22px;display:grid;grid-auto-flow:column;grid-template-columns:230px;grid-auto-columns:minmax(0,1fr);align-items:center}
.fl-packsec .fl-packs-head{padding:22px 28px;display:flex;flex-direction:column}
.fl-packsec .fl-packs-head .d{font:600 12px/1.2 var(--site-font-body);letter-spacing:.16em;text-transform:uppercase;color:var(--fl-mut)}
.fl-packsec .fl-packs-head span+span{font-family:var(--site-font-heading);font-weight:300;letter-spacing:-.025em;font-size:24px;margin-top:6px;font-style:italic}
.fl-packsec .fl-pack{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 14px;padding:22px 28px;border-left:1px solid var(--fl-line)}
.fl-packsec .fl-pack>div{flex:1 1 auto;display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:16px;align-items:center}
.fl-packsec .fl-pack .d{font-size:26px;line-height:1.1;white-space:nowrap}
.fl-packsec .fl-pack .mk{font-size:14px;grid-row:2}
.fl-packsec .fl-pack-price{grid-column:2;grid-row:1/3;font-family:var(--site-font-heading);font-weight:300;letter-spacing:-.02em;font-size:24px;white-space:nowrap}
.fl-packsec .fl-pack>.fl-btn{min-height:46px;padding:0 20px}

.fl-teachers .fl-tgrid{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));gap:40px}
.fl-teachers .fl-tgrid>div{display:flex;flex-direction:column;gap:16px}
.fl-teachers .fl-arch{height:560px}
.fl-teachers h3{font-size:min(40px,2.78vw);line-height:1.05}
.fl-teachers h3+p{margin-top:8px}
.fl-teachers .fl-with{display:inline-flex;gap:8px;align-items:center;margin-top:12px;min-height:44px;font-weight:600;color:var(--fl-clay)}

.fl.fl-numbers{padding-top:112px;padding-bottom:112px}
.fl-numbers ul{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr))}
.fl-numbers li{padding:0 28px;border-left:1px solid color-mix(in srgb,var(--fl-clay-fg) 40%,transparent)}
.fl-numbers li p:first-child{font-size:min(150px,10.42vw);line-height:.9;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.fl-numbers li p:last-child{font-size:26px;margin-top:10px;line-height:1.2}

.fl.fl-studio{padding-top:32px}
.fl-studio .fl-shead{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:36px}
.fl-studio .fl-shead button{background-color:transparent;border:0;font:600 16px var(--site-font-body);color:var(--fl-ink);min-height:44px;padding:0;cursor:pointer}
.fl-studio .fl-ggrid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-template-rows:300px 300px;gap:20px}
.fl-studio .fl-zm{height:100%;border-radius:22px}
.fl-studio .fl-g1{grid-column:1/8;grid-row:1/3}
.fl-studio .fl-g2{grid-column:8/11;grid-row:1/3}
.fl-studio .fl-g2 .fl-zm{border-radius:999px 999px 22px 22px}
.fl-studio .fl-gside{display:contents}
.fl-studio .fl-g3{grid-column:11/13;grid-row:1/2}
.fl-studio .fl-nocap .fl-g3{grid-row:1/3}
.fl-studio .fl-gcap{grid-column:11/13;grid-row:2/3;background:var(--fl-sand);border-radius:22px;padding:24px;display:flex;align-items:flex-end}
.fl-studio .fl-gn2 .fl-gcap{grid-row:1/3}
.fl-studio .fl-gn1 .fl-g1{grid-column:1/11}
.fl-studio .fl-gn1.fl-nocap .fl-g1{grid-column:1/13}
.fl-studio .fl-gn2.fl-nocap .fl-g2{grid-column:8/13}
.fl-studio .fl-gcap p{font-size:30px;line-height:1.1;color:var(--fl-clay)}

.fl-members .fl-mgrid{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,4fr);gap:min(96px,6.67vw);align-items:end}
.fl-members .fl-lead{margin-top:18px;font-size:min(76px,5.28vw);line-height:1.02;letter-spacing:-.03em}
.fl-members .fl-by{margin-top:22px;display:flex;align-items:center;gap:12px}
.fl-members .fl-by .mut{font-size:14px}
.fl-members .fl-mono{width:44px;height:44px;border-radius:50%;background:var(--fl-clay);color:var(--fl-clay-fg);display:flex;align-items:center;justify-content:center;font-weight:600}
.fl-members .fl-mside{display:flex;flex-direction:column;gap:28px}
.fl-members .fl-mside figure{padding-top:20px;border-top:1px solid var(--fl-line)}
.fl-members .fl-mside blockquote{font-size:30px;line-height:1.2}
.fl-members .fl-mside figcaption{margin-top:12px;font-weight:600}
.fl-members .fl-mside figcaption span{font-weight:400}

.fl-visit .fl-vgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:min(96px,6.67vw);align-items:center}
.fl-visit .fl-vgrid.fl-nomap{grid-template-columns:minmax(0,1fr);max-width:760px}
.fl-visit .fl-map{border-radius:999px 999px 22px 22px}
.fl-visit .fl-mapin{display:block;position:relative;height:640px;border-radius:999px 999px 22px 22px;overflow:hidden;background:color-mix(in srgb,var(--fl-paper) 42%,var(--fl-line))}
.fl-visit .fl-mapin svg{position:absolute;inset:0;width:100%;height:100%}
.fl-visit .fl-pin{position:absolute;left:0;right:0;bottom:48%;display:flex;flex-direction:column;align-items:center}
.fl-visit .fl-pin span{background:var(--fl-ink);color:var(--fl-paper);font:600 14px var(--site-font-body);padding:9px 14px;border-radius:999px;white-space:nowrap}
.fl-visit .fl-pin i{width:16px;height:16px;border-radius:50%;background:var(--fl-clay);border:3px solid var(--fl-paper);margin-top:6px}
.fl-visit .fl-maptap{position:absolute;left:0;right:0;bottom:14px;display:flex;justify-content:center}
.fl-visit .fl-maptap span{font-size:13px;background:var(--fl-paper);padding:6px 12px;border-radius:999px;white-space:nowrap}
.fl-visit .fl-vside{display:flex;flex-direction:column;gap:26px}
.fl-visit .fl-addr{display:flex;gap:12px;font-size:19px}
.fl-visit .fl-addr svg{color:var(--fl-clay)}
.fl-visit .fl-hours li{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-radius:12px;border-bottom:1px solid var(--fl-line)}
.fl-visit .fl-hours li[aria-current]{padding:12px 14px;background:var(--fl-ink);color:var(--fl-paper);border-bottom:0}
.fl-visit .fl-hours li span:last-child{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.fl-visit .fl-vgo{display:flex;gap:10px;flex-wrap:wrap}
.fl-visit .fl-contact{font-size:14px}


.fl.fl-close{height:720px;color:var(--fl-paper);background:var(--fl-ink);overflow:hidden}
.fl-close .fl-cover{object-position:30% 50%}
.fl-close .fl-wash{position:absolute;inset:0;background:linear-gradient(to top,color-mix(in srgb,var(--fl-ink) 85%,transparent),color-mix(in srgb,var(--fl-ink) 45%,transparent) 60%,color-mix(in srgb,var(--fl-ink) 30%,transparent))}
.fl-close .fl-close-body{position:absolute;left:max(64px,calc(50% - 656px));right:max(64px,calc(50% - 656px));bottom:88px;display:flex;flex-direction:column;gap:24px;align-items:flex-start}
.fl-close h2{font-size:min(140px,9.73vw);line-height:.92;letter-spacing:-.04em;white-space:pre-line}
.fl-close p{font-size:20px;max-width:520px}

@media (prefers-reduced-motion: no-preference){
.fl :is(.fl-btn,.fl-btn2,.fl-chip,.fl-fchip,.fl-seg){transition:background-color var(--site-motion-base),color var(--site-motion-base),border-color var(--site-motion-base),transform var(--site-motion-fast),box-shadow var(--site-motion-base)}
.fl :is(.fl-btn,.fl-btn2,.fl-chip,.fl-fchip,.fl-seg):active{transform:scale(.98)}
.fl .fl-ul{transition:background-size var(--site-motion-slow)}
.fl .fl-tile img{transition:transform var(--site-motion-slow) var(--site-ease)}
.fl .fl-tile:hover img{transform:scale(1.04)}
.fl .fl-lift{transition:transform var(--site-motion-base),box-shadow var(--site-motion-base),border-color var(--site-motion-base),background-color var(--site-motion-base)}
.fl .fl-lift:hover{transform:translateY(-6px);box-shadow:0 22px 44px color-mix(in srgb,var(--fl-ink) 14%,transparent)}
.fl .fl-row{transition:background-color var(--site-motion-base)}
.fl .fl-chev svg{transition:rotate var(--site-motion-slow) var(--site-ease)}
.fl .fl-kb{animation:fl-kb calc(var(--site-motion-slow)*1.5) var(--site-ease) both}
.fl .fl-rise{animation:fl-rise calc(var(--site-motion-slow)*1.5) var(--site-ease) backwards}
}
@keyframes fl-kb{from{transform:scale(1.04)}}
@keyframes fl-rise{from{transform:translateY(.25em)}}

${PHONE}{
.fl{font-size:16px}
.fl.fl-s,.fl.fl-pad{padding:72px 20px}
.fl :is(h1,h2,h3).fl-h2{font-size:48px}
.fl .fl-btn,.fl .fl-btn2{min-height:52px}
.fl .fl-btn{padding:0 24px}
.fl .fl-btn2{padding:0 22px}
.fl .fl-head{flex-direction:column;align-items:stretch;gap:14px;margin-bottom:36px}
.fl .fl-note{font-size:17px}
.fl .fl-more{margin-bottom:-3px}

.fl.fl-hero{height:auto;min-height:760px;display:flex;align-items:flex-end}
.fl-hero .fl-cover{object-position:60% 40%}
.fl-hero .fl-wash{background:linear-gradient(to top,color-mix(in srgb,var(--fl-ink) 86%,transparent) 0%,color-mix(in srgb,var(--fl-ink) 70%,transparent) 46%,color-mix(in srgb,var(--fl-ink) 12%,transparent) 72%,color-mix(in srgb,var(--fl-ink) 45%,transparent) 100%)}
.fl.fl-strip{padding:18px 20px;justify-content:flex-start;gap:6px 18px;font-size:24px}

.fl-hero .fl-hero-body{position:relative;inset:auto;flex:1;min-width:0;padding:96px 20px 106px;display:flex;flex-direction:column;gap:22px}
.fl-hero .fl-hero-body>.lb{margin-bottom:-4px}
.fl-hero :is(h1,h2){font-size:66px;align-self:auto}
/* A long headline or word is set smaller and wraps, and the opening grows: never cut off. */
.fl-hero .fl-w{max-width:100%;overflow-wrap:anywhere}
.fl-hero :is(h1,h2)[data-len=l]{font-size:44px}
.fl-hero .fl-hero-line{font-size:17px;max-width:340px}
.fl-hero .fl-hero-go{max-width:340px}
.fl-hero .fl-next{left:20px;bottom:40px}

.fl-tt .fl-in{display:block}
.fl-tt .fl-in>.fl-head{margin-bottom:24px}
.fl-tt .fl-in>.fl-days{gap:6px;overflow-x:auto;margin:0 -20px 20px;padding:2px 20px}
.fl-tt .fl-day{min-height:60px;flex:1;min-width:44px}
.fl-tt .fl-filters{margin-bottom:20px}
.fl-tt .fl-row{padding:20px 12px;margin:0 -12px;grid-template-columns:112px 1fr;gap:6px 10px;align-items:start}
.fl-tt .fl-t{font-size:40px;white-space:nowrap}
.fl-tt .fl-t small{font-size:14px;margin-left:3px}
.fl-tt .fl-what{gap:2px 0;font-size:14px;padding-bottom:6px}
.fl-tt .fl-what h3{font-family:var(--site-font-body);font-weight:600;font-size:18px;letter-spacing:0;line-height:1.55}
.fl-tt .fl-coach-phone{gap:0}
.fl-tt .fl-coach-phone::after{content:" ·";white-space:pre;margin-right:.3em}
.fl-tt .fl-face{display:none}
.fl-tt .fl-state{grid-column:1;grid-row:2;align-self:center;margin-top:8px;white-space:nowrap}
.fl-tt .fl-tag-full{font-size:16px}
.fl-tt .fl-act{grid-column:2;grid-row:2;margin-top:8px}

.fl-faq .fl-fgrid{display:flex;flex-direction:column;gap:28px}
.fl-faq summary{min-height:72px;font-size:22px}
.fl-faq details p{font-size:16px}

.fl-first .fl-fgrid{display:flex;flex-direction:column;gap:36px}
.fl-first .fl-arch{height:420px}
.fl-first .fl-fside{gap:22px}
.fl-first .fl-lede{font-size:17px}
.fl-first li{grid-template-columns:44px 1fr;padding:16px 0}
.fl-first li>.fr{font-size:34px}
.fl-first .fl-st{font-size:17px}

.fl-classes .fl-tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 14px}
.fl-classes .fl-arch{height:220px}
.fl-classes h3{font-size:26px}
.fl-classes h3+p{font-size:14px}
.fl-classes .fl-nx{font-size:13px}




.fl-batches .fl-cards{grid-template-columns:minmax(0,1fr);gap:0}
.fl-batches .fl-bcard{border:0;border-top:1px solid var(--fl-dline);border-radius:0;padding:22px 0;display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:end;text-align:left}
.fl-batches .fl-btop .lb{grid-column:1/3;grid-row:1}
.fl-batches .fl-bcard h3{font-size:28px;line-height:1.1;grid-column:1;grid-row:2}
.fl-batches .fl-bdesc{font-size:14px;grid-column:1/-1}
.fl-batches .fl-bmeta{font-size:14px;grid-column:1;grid-row:3;margin-top:-2px}
.fl-batches .fl-btop span:last-child:not(.lb){grid-column:1;grid-row:4;margin-top:-2px}
.fl-batches .fl-btime{font-size:38px;white-space:nowrap;grid-column:2;grid-row:2/5}
.fl-batches .fl-bcard>.fl-btn{grid-column:1/3;margin-top:14px}
.fl-batches .fl-bcard .fl-one{display:none}
.fl-batches .fl-one-end{display:block;margin-top:8px}
.fl-batches .fl-one-end ul{list-style:none;margin:0;padding:0 0 0 16px}

.fl.fl-packsec.fl-after-plans{padding-top:40px}
.fl-plans .fl-rnd{text-align:left}
.fl-plans .fl-head{align-items:flex-start;text-align:left;margin-bottom:40px}
.fl-plans .fl-head>.mk{margin-top:14px}
.fl-plans .fl-pcards{grid-template-columns:minmax(0,1fr)}
.fl-plans .fl-pcard{padding:28px 22px}
.fl-plans .fl-hi>.lb{left:22px}
.fl-plans .fl-pcard h3{font-size:34px}
.fl-plans .fl-price{font-size:44px}
.fl-packsec .fl-packs{padding:8px 20px;display:block}
.fl-packsec .fl-packs-head{padding:16px 0}
.fl-packsec .fl-pack{padding:18px 0;border-left:0;border-top:1px solid var(--fl-line)}
.fl-packsec .fl-pack>div{flex:1 1 100%;grid-template-columns:minmax(0,1fr)}
.fl-packsec .fl-pack-price{grid-column:1;grid-row:3;margin-top:10px}
.fl-packsec .fl-pack>.fl-btn{margin-top:-46px;margin-left:auto}

.fl-teachers .fl-tgrid{grid-template-columns:minmax(0,1fr)}
.fl-teachers .fl-arch{height:340px}
.fl-teachers h3{font-size:32px}

.fl.fl-numbers{padding-top:64px;padding-bottom:64px}
.fl-numbers ul{grid-template-columns:minmax(0,1fr)}
.fl-numbers li{padding:22px 0;border-left:0;border-top:1px solid color-mix(in srgb,var(--fl-clay-fg) 40%,transparent)}
.fl-numbers li p:first-child{font-size:88px}
.fl-numbers li p:last-child{font-size:22px}

.fl.fl-studio{padding-top:24px}
.fl-studio .fl-shead{margin-bottom:24px}
.fl-studio .fl-ggrid{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none;gap:10px}
.fl-studio .fl-zm{border-radius:16px}
.fl-studio .fl-ggrid .fl-g1{grid-column:1/3;grid-row:auto;height:240px}
.fl-studio .fl-ggrid .fl-g2{grid-column:auto;grid-row:auto;height:260px}
.fl-studio .fl-g2 .fl-zm{border-radius:999px 999px 16px 16px}
.fl-studio .fl-gside{display:flex;flex-direction:column;gap:10px}
.fl-studio .fl-ggrid .fl-g3{height:170px}
.fl-studio .fl-gcap{background:transparent;border-radius:0;padding:0;display:block}
.fl-studio .fl-gcap p{font-size:20px;line-height:1.2}

.fl-members .fl-mgrid{grid-template-columns:minmax(0,1fr);gap:40px}
.fl-members .fl-lead{font-size:40px}
.fl-members .fl-mside blockquote{font-size:24px}

.fl-visit .fl-vgrid{display:flex;flex-direction:column;gap:36px}
.fl-visit .fl-mapin{height:380px;border-radius:200px 200px 18px 18px}
.fl-visit .fl-addr{font-size:17px}


.fl.fl-close{height:620px}
.fl-close .fl-close-body{left:20px;right:20px;bottom:48px}
.fl-close h2{font-size:58px}
.fl-close p{font-size:17px}
}
@media (min-width: 1024px) and (max-width: 1279.98px){
.fl-hero :is(h1,h2){font-size:10.5vw}
.fl-hero .fl-hero-body{grid-template-columns:minmax(0,1fr) 320px}
.fl-hero .fl-next{left:calc(100% - 64px - 320px)}
.fl-tt .fl-day{min-width:72px}
.fl-tt .fl-row{grid-template-columns:150px minmax(0,1fr) 150px 150px}
.fl-numbers li p:first-child{font-size:7.6vw}
}
`;

/**
 * The sheet, every selector led by \`.fl.fl\` (a section's own class, twice):
 * it outranks the look's dress rules for the house blocks
 * (\`:root [data-site-section] h2\`), which it replaces here.
 */
export const FLOW_CSS = RULES.replace(/\.fl(?![-\w])/g, ".fl.fl").replace(
    // A line that opens on a section's own class (`.fl-tt .fl-row`).
    /(^|\n)\.fl-/g,
    "$1.fl.fl.fl-",
);
