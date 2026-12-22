import { LOOKS } from "@saroh/block-contract";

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
    return `
            ${h}[data-site-header-layout="overPhoto"] {
                background: transparent;
                background-image: none;
                border-bottom: 1px solid color-mix(in srgb, var(--cl-hero-fg) 25%, transparent);
            }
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
                ${h} nav a {
                    padding-block: 10px 6px;
                }
            }
            ${f} {
                border-top: 0;
                padding: 48px 0 40px;
            }
            ${f} > div {
                max-width: none;
                padding-inline: 20px;
            }
            ${f} [data-site-footer-name] {
                font: 600 22px/1.2 var(--site-font-body);
                letter-spacing: 0.34em;
                text-transform: uppercase;
            }
            ${f} [data-site-footer-name] [data-site-wordmark-tag] {
                font: 500 10px/1 var(--site-font-body);
                letter-spacing: 0.3em;
                color: color-mix(in srgb, currentColor 85%, transparent);
            }
            ${f} [data-site-footer-name] + p {
                max-width: none;
                font: italic 400 24px/1.6 var(--site-font-heading);
                letter-spacing: -0.02em;
                color: color-mix(in srgb, hsl(var(--site-footer-fg)) 90%, hsl(var(--site-footer-bg)));
            }
            ${f} [data-site-footer-action] {
                min-height: 52px;
                padding: 0 22px;
                border-radius: 0;
                font: 500 13px/1 var(--site-font-body);
                letter-spacing: 0.16em;
                text-transform: uppercase;
            }
            @media (min-width: 700px) {
                ${f} {
                    padding: 80px 0 48px;
                }
                ${f} > div {
                    padding-inline: 72px;
                }
                ${f} [data-site-footer-name] {
                    font-size: 28px;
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

/** The gym looks' own motion (`LOOKS.<id>.motion`): how long a move may take. */
const M = LOOKS.club.motion;

const BODY = "var(--site-font-body)";
const SERIF = "var(--site-font-heading)";
/** The board's small spaced capitals. */
const CAPS = (px: number, track: number) =>
    `font:500 ${px}px/1.3 ${BODY};letter-spacing:${track}em;text-transform:uppercase`;

/*
 * The sections are the kit's (`looks/ironworks`, under `cl` names): these
 * rules lay the same markup out as Club's board. The opening and the
 * coaches are Club's own drawing (`./hero`, `./coaches`).
 */
const RULES = `
.cl{
  ${TONE.page}
  position:relative;box-sizing:border-box;background:var(--bgc);color:var(--fgc);
  font:400 16px/1.6 ${BODY};text-align:left;overflow-x:clip;
}
.cl.cl-classes,.cl.cl-plans,.cl.cl-room,.cl.cl-visit{${TONE.paper}}
.cl.cl-batches{${TONE.dark}${INK_TOKENS}}
.cl.cl-numbers{${TONE.green}${GREEN_TOKENS}}
[data-site-band="surface"]>.cl{${TONE.page}${TONE.paper}}
[data-site-band="inverse"]>.cl{${TONE.dark}}
[data-site-band="accent"]>.cl{${TONE.green}}
.cl *,.cl *::before,.cl *::after{box-sizing:border-box}
.cl :is(h1,h2,h3,p,ul,ol,blockquote,figure){margin:0;padding:0}
.cl :is(ul,ol){list-style:none}
.cl :is(h1,h2,h3){color:inherit;font-weight:400;text-wrap:wrap}
.cl a{color:inherit;text-decoration:none}
.cl.cl-pad{padding:136px 72px}
.cl .cl-in{max-width:none}
.cl .d,.cl .se{font-family:${SERIF};font-weight:400;letter-spacing:-.02em}
.cl .cl-h2{font-size:104px;line-height:.95;letter-spacing:-.025em;text-wrap:balance;white-space:pre-line}
.cl .lb{${CAPS(11, 0.2)};line-height:1.2;color:var(--mut)}
.cl .mk{color:var(--mut)}
.cl img{display:block;width:100%;height:100%;object-fit:cover}
.cl svg{flex:none;stroke-width:1.6}
.cl .cl-rnd,.cl-first .lb,.cl-members .cl-lbh{display:flex;align-items:center;gap:14px}
.cl .cl-rnd{margin-bottom:48px}
.cl .cl-rnd i,.cl-first .lb::after,.cl-members .cl-lbh::after{content:"";flex:1;height:1px;background:color-mix(in srgb,currentColor 35%,transparent)}
.cl .cl-btn{white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:12px;min-height:56px;padding:0 28px;border-radius:0;${CAPS(13, 0.16)};line-height:1;cursor:pointer;text-decoration:none;background:transparent;color:var(--fgc);border:1px solid var(--fgc)}
.cl .cl-btn svg{width:16px;height:16px}
.cl .cl-btn:hover{background:var(--fgc);color:var(--bgc)}
.cl .cl-bv,.cl-plans .cl-pcard .cl-bo{padding:0 30px;background:var(--fill);color:var(--fill-fg);border-color:var(--fill)}
.cl .cl-bv:hover,.cl-plans .cl-pcard .cl-bo:hover{background:var(--fill-h);border-color:var(--fill-h);color:var(--fill-fg)}
.cl .cl-wide{width:100%}
.cl :is(a,button,summary):focus-visible{outline:3px solid var(--focus);outline-offset:3px}
.cl .cl-ul{background-image:linear-gradient(currentColor,currentColor);background-repeat:no-repeat;background-position:0 100%;background-size:0 1.5px}
.cl .cl-ul:hover{background-size:100% 1.5px}
.cl .cl-tile{display:block;position:relative;text-decoration:none;color:inherit}
.cl .cl-pic{display:block;width:100%;height:100%;padding:0;border:0;border-radius:0;background:var(--soft);overflow:hidden;cursor:pointer}
.cl .cl-chip,.cl .cl-fchip,.cl .cl-seg{min-height:44px;padding:0 4px;background:none;border:0;border-radius:0;border-bottom:2px solid transparent;${CAPS(12, 0.14)};cursor:pointer;white-space:nowrap;color:var(--mut)}
.cl .cl-chip[aria-selected=true],.cl .cl-fchip[aria-pressed=true],.cl .cl-seg[aria-pressed=true]{border-bottom-color:var(--fgc);color:var(--fgc)}
.cl .cl-chip:hover,.cl .cl-fchip:hover,.cl .cl-seg:hover{color:var(--fgc)}
.cl .cl-filters::before,.cl .cl-seg-group::before{${CAPS(11, 0.2)};color:var(--fgc)}
.cl .cl-head{display:flex;justify-content:space-between;align-items:flex-end;gap:48px}
.cl .cl-head>p{max-width:400px}
.cl .cl-note{padding:40px 0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);font-family:${SERIF};font-size:30px;line-height:1.2}
.cl .cl-sk{background:color-mix(in srgb,var(--fgc) 8%,transparent)}
.cl .cl-arrowlink{display:inline-flex;align-items:center;gap:8px;min-height:44px;${CAPS(12, 0.16)}}
.cl .cl-arrowlink svg{width:14px;height:14px}
.cl .cl-tag{display:inline-flex;align-items:center;gap:6px;${CAPS(11, 0.14)};color:var(--acc)}
.cl .cl-tag-full{font:600 16px/1.6 ${BODY};letter-spacing:0;text-transform:none;color:var(--mut)}
.cl .cl-face,.cl .cl-mono,.cl .cl-scrim{display:none}
.cl .cl-lbh{font:inherit}

/* 1 Hero */
.cl.cl-hero{height:980px;overflow:hidden;background:var(--cl-hero);color:var(--cl-hero-fg);--fgc:var(--cl-hero-fg);--bgc:var(--cl-hero);--focus:var(--cl-hero-fg)}
.cl-hero .cl-hero-img{position:absolute;inset:0;object-position:center 55%}
.cl-hero .cl-wash{position:absolute;inset:0;background:linear-gradient(to top,${WASH(88)} 0%,${WASH(50)} 40%,${WASH(10)} 68%,${WASH(50)} 100%)}
.cl-hero .cl-hero-body{position:absolute;left:72px;right:72px;bottom:64px;display:flex;flex-direction:column;gap:40px}
.cl-hero .cl-hero-h{font-family:${SERIF};font-weight:400;font-size:200px;line-height:.86;letter-spacing:-.035em;white-space:pre-line}
.cl-hero .cl-hero-row{display:flex;justify-content:space-between;align-items:flex-end;gap:48px;padding-top:28px;border-top:1px solid color-mix(in srgb,var(--cl-hero-fg) 35%,transparent)}
.cl-hero .cl-hero-row>p{max-width:460px;font-size:18px;line-height:1.55}
.cl-hero .cl-hero-go{display:flex;gap:12px;flex-wrap:wrap}

/* 2 First visit */
.cl-first .cl-grid{display:grid;grid-template-columns:minmax(0,8fr) minmax(0,4fr);column-gap:96px;align-items:end}
.cl-first .cl-grid>div:first-child{display:contents}
.cl-first .lb{grid-column:1/-1;margin-bottom:56px}
.cl-first h2{font-size:88px;line-height:1.02}
.cl-first .cl-side{display:flex;flex-direction:column}
.cl-first .cl-side>p{order:3;margin-top:12px;font-size:13px;color:var(--mut)}
.cl-first li{display:flex;gap:14px;padding:16px 0;border-top:1px solid var(--rule)}
.cl-first li svg{width:18px;height:18px;margin-top:4px;color:var(--acc)}
.cl-first .cl-side>div{border-top:1px solid var(--rule);padding-top:24px}

/* 3 Floors */
.cl-classes .cl-head{margin-bottom:72px}
.cl-classes .cl-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px;counter-reset:cl-floor}
.cl-classes .cl-tile{display:flex;flex-direction:column;gap:18px;counter-increment:cl-floor}
.cl-classes .cl-tile>img,.cl-classes .cl-tile-blank,.cl-classes .cl-tile.cl-sk{height:640px}
.cl-classes .cl-tile-blank{display:block;background:var(--soft)}
.cl-classes .cl-tile-words{display:flex;flex-direction:column;gap:18px}
.cl-classes .cl-tile-words .d{font-size:64px;line-height:.95}
.cl-classes .cl-tile-line{max-width:360px;color:var(--mut)}
.cl-classes .cl-go{order:-1;display:flex;align-items:baseline;gap:8px;border-top:1px solid var(--fgc);padding-top:14px;${CAPS(12, 0.16)}}
.cl-classes .cl-go::before{content:counter(cl-floor,decimal-leading-zero);margin-right:auto;${CAPS(11, 0.2)}}
.cl-classes .cl-go svg{width:14px;height:14px;align-self:center}

/* 4 Timetable */
.cl-tt .cl-in{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end}
.cl-tt .cl-in>*{grid-column:1/-1}
.cl-tt .cl-in>.cl-head{grid-column:1;margin-bottom:28px}
.cl-tt .cl-in>.cl-days{grid-column:2;display:flex;gap:22px;margin-bottom:28px}
.cl-tt .cl-day{display:inline-flex;align-items:center;gap:.5em}
.cl-tt .cl-day .d{font:inherit;letter-spacing:inherit}
.cl-tt .cl-filters{display:flex;gap:24px;align-items:center;overflow-x:auto;margin-bottom:36px;padding-bottom:6px}
.cl-tt .cl-filters::before{content:"Show"}
.cl-tt .cl-rows{border-bottom:1px solid var(--rule)}
.cl-tt .cl-row{display:grid;grid-template-columns:150px minmax(0,1fr) 304px 220px 170px;gap:24px;align-items:center;padding:24px 16px;margin:0 -16px;border-top:1px solid var(--rule)}
.cl-tt .cl-row:hover{background:var(--soft)}
.cl-tt .cl-rowtop,.cl-tt .cl-desk-tag{display:contents}
.cl-tt .cl-t{font-size:60px;line-height:.9;font-variant-numeric:tabular-nums;white-space:nowrap}
.cl-tt .cl-t small{font-size:.4em;margin-left:.3em;letter-spacing:0}
.cl-tt .cl-what{display:flex;flex-direction:column;gap:6px;align-items:flex-start;min-width:0}
.cl-tt h3{font-family:${SERIF};font-size:34px;line-height:1;letter-spacing:-.02em}
.cl-tt .cl-what .mk{font-size:14px}
.cl-tt .cl-state{display:flex;flex-direction:column;gap:4px;align-items:flex-start}
.cl-tt .cl-places{font-weight:600;color:var(--acc)}
.cl-tt .cl-wait-line{font-size:14px}
.cl-tt .cl-act{justify-self:end}
.cl-tt .cl-act .cl-btn{min-height:46px;padding:0 22px}
.cl-tt .cl-act .cl-bo{padding:0 16px}
.cl-tt .cl-coach-phone,.cl-tt .cl-phone-only,.cl-tt .cl-phone-only-tag{display:none}
.cl-tt .cl-week{margin-top:28px}

/* 5 Batches */
.cl-batches .cl-head{margin-bottom:72px}
.cl-batches .cl-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
.cl-batches .cl-bcard{padding:8px 40px;border-left:1px solid var(--rule);display:flex;flex-direction:column;gap:14px;height:100%}
.cl-batches .cl-btop{display:contents}
.cl-batches .cl-btop>span:nth-child(2){order:3;font-weight:600;color:var(--acc);font-size:14px}
.cl-batches .cl-btime{order:1;font-size:88px;line-height:.9}
.cl-batches .cl-bcard>div:not([class]){order:2}
.cl-batches h3{font-family:${SERIF};font-size:36px;line-height:1;font-style:italic;letter-spacing:-.02em}
.cl-batches .cl-bmeta{margin-top:14px}
.cl-batches .cl-bmeta span+span::before{content:" · "}
.cl-batches .cl-bcard>.cl-btn{order:4;width:auto;align-self:flex-start;margin-top:8px}
.cl-batches .cl-one{order:5;margin-top:-8px;align-self:flex-start;min-height:44px;display:flex;align-items:center;${CAPS(12, 0.16)};color:color-mix(in srgb,var(--fgc) 94%,var(--bgc));background-color:transparent;border:0;border-bottom:1px solid color-mix(in srgb,var(--fgc) 42%,var(--bgc));border-radius:0;padding:0;cursor:pointer}
.cl-batches .cl-bnote{margin:0 0 28px;font-size:15px;color:var(--mut)}

/* 6 Membership and packs */
.cl-plans .cl-head{margin-bottom:72px}
.cl-plans .cl-seg-group{display:flex;gap:22px;align-items:center}
.cl-plans .cl-seg-group::before{content:"Billing"}
.cl-plans .cl-pcards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch;counter-reset:cl-plan}
.cl-plans .cl-pcard{padding:48px 40px;border-top:1px solid var(--fgc);display:flex;flex-direction:column;gap:22px;counter-increment:cl-plan}
.cl-plans .cl-pcard.cl-hi{background:var(--fill);color:var(--fill-fg);border-top-color:var(--fill);--rule:color-mix(in srgb,var(--fill-fg) 30%,transparent);--acc:var(--fill-fg);--focus:var(--fill-fg)}
.cl-plans .cl-pcard>.lb{line-height:1.3}
.cl-plans .cl-pcard:not(.cl-hi)>.lb{font-size:0}
.cl-plans .cl-pcard:not(.cl-hi)>.lb::before{content:counter(cl-plan,decimal-leading-zero);font-size:11px}
.cl-plans .cl-hi>.lb{color:color-mix(in srgb,var(--fill-fg) 80%,var(--fill))}
.cl-plans .cl-pcard h3{font-size:52px;line-height:1}
.cl-plans .cl-pline{margin-top:-14px;color:color-mix(in srgb,currentColor 85%,transparent)}
.cl-plans .cl-price{font-size:56px;line-height:1}
.cl-plans .cl-price>span:nth-child(2){font:400 15px/1.3 ${BODY};letter-spacing:0;margin-left:8px}
.cl-plans .cl-gst{font-size:14px;margin-top:-12px;color:color-mix(in srgb,currentColor 85%,transparent)}
.cl-plans .cl-ticks:empty{display:none}
.cl-plans .cl-ticks li{padding:12px 0;border-top:1px solid var(--rule);display:flex;gap:12px}
.cl-plans .cl-ticks svg{width:16px;height:16px;color:var(--acc)}
.cl-plans .cl-pcard>.cl-btn{margin-top:auto}
.cl-plans .cl-hi .cl-bv{background:var(--fill-fg);color:var(--fill);border-color:var(--fill-fg)}
.cl-plans .cl-hi .cl-bv:hover{background:var(--cl-bg);border-color:var(--cl-bg);color:var(--fill)}
.cl-plans.cl-has-packs{padding-bottom:0}
.cl-plans.cl-after-plans{padding-top:72px}
.cl-plans .cl-packs{border-top:1px solid var(--fgc);border-bottom:1px solid var(--rule);display:grid;grid-template-columns:190px;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);align-items:center}
.cl-plans .cl-packs-head{padding:24px 0;display:flex;flex-direction:column;gap:6px}
.cl-plans .cl-packs-head .d{${CAPS(11, 0.2)}}
.cl-plans .cl-packs-head>span:nth-child(2){font-family:${SERIF};font-size:24px;font-style:italic;letter-spacing:-.02em;line-height:1.2}
.cl-plans .cl-pack{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;padding:22px;border-left:1px solid var(--rule)}
.cl-plans .cl-pack>div:first-child{flex:1 1 9em}
.cl-plans .cl-pack .d{display:block;font-size:25px;line-height:1.05}
.cl-plans .cl-pack .mk{font-size:14px}
.cl-plans .cl-pack-price{font-family:${SERIF};font-size:26px;letter-spacing:-.02em;white-space:nowrap}
.cl-plans .cl-pack .cl-btn{min-height:46px;padding:0 18px}

/* 7 Coaches */
.cl-coaches .cl-h2{margin-bottom:64px}
.cl-coaches .cl-cgrid{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:96px;align-items:start}
.cl-coaches .cl-clist{border-bottom:1px solid var(--rule)}
.cl-coaches .cl-cn{width:100%;display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:14px 0;background:none;border:0;border-top:1px solid var(--rule);border-radius:0;cursor:pointer;text-align:left;color:inherit;font:inherit}
.cl-coaches .cl-cn .d{font-size:68px;line-height:1.05;color:var(--dim)}
.cl-coaches .cl-cn .lb{white-space:nowrap}
.cl-coaches .cl-cn:hover .d,.cl-coaches .cl-cn:focus-visible .d,.cl-coaches .cl-cn[aria-current=true] :is(.d,.lb){color:var(--fgc)}
.cl-coaches .cl-cfig{display:flex;flex-direction:column;gap:18px}
.cl-coaches .cl-pic{height:700px;cursor:default}
.cl-coaches .cl-pic img{object-position:50% 30%}
.cl-coaches figcaption{display:flex;flex-direction:column;gap:12px}
.cl-coaches figcaption .lb{color:var(--fgc)}
.cl-coaches .cl-bio{font-size:32px;line-height:1.15}
.cl-coaches .cl-arrowlink{align-self:flex-start;gap:10px;color:var(--acc)}

/* 8 Numbers */
.cl-numbers.cl-pad{padding-top:112px;padding-bottom:112px}
.cl-numbers .cl-ngrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.cl-numbers .cl-n{padding:8px 36px;border-left:1px solid var(--rule)}
.cl-numbers .cl-n .d{display:block;font-size:168px;line-height:.85;font-variant-numeric:tabular-nums}
.cl-numbers .cl-n>span:nth-child(2){display:block;margin-top:16px;${CAPS(11, 0.2)};color:var(--mut)}

/* 9 Gallery */
.cl.cl-room{padding:8px}
.cl-room .cl-in{display:flex;flex-direction:column}
.cl-room .cl-head{order:1;padding:22px 64px 14px;align-items:center}
.cl-room .cl-h2{${CAPS(11, 0.2)};line-height:1.2;color:var(--mut)}
.cl-room .cl-head>p{max-width:none;font-size:14px}
.cl-room .cl-rgrid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-template-rows:380px 380px;gap:8px}
.cl-room .cl-rgrid>li:nth-child(1){grid-column:1/9;grid-row:1/2}
.cl-room .cl-rgrid>li:nth-child(2){grid-column:9/13;grid-row:1/3}
.cl-room .cl-rgrid>li:nth-child(3){grid-column:1/5;grid-row:2/3}
.cl-room .cl-rgrid>li:nth-child(4){grid-column:5/9;grid-row:2/3}
.cl-room .cl-rgrid>li:nth-child(n+5){display:none}
.cl-room .cl-rgrid:not(:has(>li:nth-child(4))){grid-template-columns:none;grid-template-rows:380px;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
.cl-room .cl-rgrid:not(:has(>li:nth-child(4)))>li{grid-column:auto;grid-row:auto}

/* 10 Members */
.cl-members .cl-lbh .lb{color:var(--mut)}
.cl-members .cl-in>blockquote{margin:56px 0 80px}
.cl-members .cl-lead{font-size:92px;line-height:1;letter-spacing:-.025em;max-width:1160px}
.cl-members footer{margin-top:24px;${CAPS(11, 0.2)};line-height:1.2}
.cl-members footer br{display:none}
.cl-members footer .mk{font:400 13px/1.3 ${BODY};letter-spacing:0;text-transform:none}
.cl-members .cl-in>blockquote footer .mk::before{content:" · "}
.cl-members .cl-mgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:64px}
.cl-members .cl-mgrid blockquote{border-top:1px solid var(--rule);padding-top:22px}
.cl-members .cl-mgrid p{font-family:${SERIF};font-size:30px;line-height:1.2;letter-spacing:-.02em}
.cl-members .cl-mgrid footer{margin-top:14px}

/* 11 Visit */
.cl-visit .cl-vgrid{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:96px;align-items:center}
.cl-visit .cl-vgrid>.cl-vside:only-child{grid-column:1/-1}
.cl-visit .cl-map{order:-1;height:620px;border:1px solid var(--rule);overflow:hidden;background:color-mix(in srgb,var(--cl-bg) 93%,var(--cl-ink))}
.cl-visit .cl-map:hover{border-color:var(--fgc)}
.cl-visit .cl-road1,.cl-visit .cl-road2{position:absolute;background:var(--cl-paper)}
.cl-visit .cl-road1{left:-5%;right:-5%;top:52%;height:26px;rotate:-4deg}
.cl-visit .cl-road2{top:-5%;bottom:-5%;left:42%;width:16px;rotate:-7deg}
.cl-visit .cl-pin{position:absolute;left:50%;top:50%;translate:-50% -100%;display:flex;flex-direction:column-reverse;align-items:center}
.cl-visit .cl-pin .lb{background:var(--cl-ink);color:var(--cl-paper);font-size:11px;letter-spacing:.18em;padding:10px 14px;white-space:nowrap}
.cl-visit .cl-pin>span:first-child{position:relative;width:12px;height:12px;margin-top:22px;background:var(--cl-green);border:2px solid var(--cl-paper)}
.cl-visit .cl-pin>span:first-child::before{content:"";position:absolute;left:50%;bottom:calc(100% + 2px);width:2px;height:22px;margin-left:-1px;background:var(--cl-ink)}
.cl-visit .cl-pin svg{display:none}
.cl-visit .cl-map .cl-go{position:absolute;bottom:0;left:0;background:var(--cl-paper);color:var(--cl-ink);font-size:13px;padding:8px 14px}
.cl-visit .cl-vside{display:flex;flex-direction:column;gap:26px}
.cl-visit .cl-rnd{margin-bottom:0}
.cl-visit .cl-addr{white-space:pre-line}
.cl-visit table{border-collapse:collapse;width:100%}
.cl-visit caption{text-align:left;padding-bottom:10px}
.cl-visit td{padding:14px 0;border-bottom:1px solid var(--rule)}
.cl-visit td+td{text-align:right;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap}
.cl-visit tr[aria-current] td{background:var(--fgc);color:var(--bgc);border-bottom:0;padding:14px}
.cl-visit .cl-vgo{display:flex;gap:10px;flex-wrap:wrap}

/* 12 Questions */
.cl-faq .cl-fgrid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:96px}
.cl-faq .cl-flist{border-bottom:1px solid var(--rule)}
.cl-faq details{border-top:1px solid var(--rule)}
.cl-faq details:first-child{border-top-color:var(--fgc)}
.cl-faq summary{list-style:none;width:100%;min-height:96px;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 0;cursor:pointer;font-family:${SERIF};font-size:36px;line-height:1.1;letter-spacing:-.02em}
.cl-faq summary::-webkit-details-marker{display:none}
.cl-faq summary svg{width:44px;height:44px;padding:13px;border:1px solid var(--fgc);stroke-linecap:square}
.cl-faq details[open] summary svg{rotate:180deg}
.cl-faq details>p{padding:0 64px 28px 0;max-width:720px;color:var(--mut)}
.cl-faq .cl-ask{margin-top:28px}
.cl-faq .cl-ask a{color:var(--acc)}

/* 13 Closing */
.cl.cl-close{height:760px;overflow:hidden;background:var(--cl-hero);color:var(--cl-hero-fg);--fgc:var(--cl-hero-fg);--bgc:var(--cl-hero);--focus:var(--cl-hero-fg)}
.cl-close .cl-close-img{position:absolute;inset:0;object-position:center}
.cl-close .cl-wash{position:absolute;inset:0;background:linear-gradient(to top,${WASH(88)},${WASH(50)} 55%,${WASH(35)})}
.cl-close .cl-close-body{position:absolute;left:72px;right:72px;bottom:80px;display:flex;justify-content:space-between;align-items:flex-end;gap:48px}
.cl-close h2{font-size:152px;line-height:.88;letter-spacing:-.03em;white-space:pre-line}
.cl-close .cl-close-go{display:flex;flex-direction:column;gap:12px;align-items:flex-start}

/* Motion: only for a visitor who has not asked for less, and never
   hiding anything: entrances move, nothing fades or waits for a scroll. */
@keyframes cl-rise{from{transform:translateY(.25em)}}
@keyframes cl-lift{from{transform:translateY(8px)}}
@media (prefers-reduced-motion: no-preference){
.cl-hero .cl-hero-h{animation:cl-rise ${M.ceiling}ms cubic-bezier(.2,.7,.2,1) both}
.cl-hero .cl-hero-row{animation:cl-lift ${M.ceiling}ms .2s ease-out both}
.cl .cl-btn,.cl .cl-chip,.cl .cl-fchip,.cl .cl-seg{transition:background-color .2s,color .2s,border-color .2s,transform .12s}
.cl .cl-btn:active{transform:scale(.98)}
.cl .cl-ul{transition:background-size ${M.slow}ms}
.cl .cl-pic img{transition:transform ${M.ceiling}ms cubic-bezier(.2,.7,.2,1)}
.cl .cl-pic:hover img{transform:scale(1.04)}
.cl-tt .cl-row{transition:background-color .2s}
.cl-visit .cl-map{transition:border-color .2s}
.cl-coaches .cl-cn .d{transition:color .2s}
.cl-faq summary svg{transition:rotate ${M.slow}ms cubic-bezier(.2,.7,.2,1)}
}

${PHONE}{
.cl{font-size:15px}
.cl.cl-pad{padding:72px 20px}
.cl .cl-h2{font-size:50px}
.cl .cl-btn{min-height:52px;padding:0 22px}
.cl .cl-bv,.cl-plans .cl-pcard .cl-bo{padding:0 24px}
.cl .cl-chip,.cl .cl-fchip,.cl .cl-seg{padding:0 6px}
.cl .cl-head{flex-direction:column;align-items:flex-start;gap:18px}
.cl .cl-rnd{margin-bottom:28px}

.cl.cl-hero{height:780px}
.cl-hero .cl-hero-img{object-position:62% 50%}
.cl-hero .cl-wash{background:linear-gradient(to top,${WASH(88)} 0%,${WASH(54)} 40%,${WASH(10)} 68%,${WASH(50)} 100%)}
.cl-hero .cl-hero-body{left:20px;right:20px;bottom:36px;gap:24px}
.cl-hero .cl-hero-h{font-size:72px}
.cl-hero .cl-hero-row{flex-direction:column;align-items:stretch;gap:22px;padding-top:0;border-top:0}
.cl-hero .cl-hero-row>p{max-width:350px;font-size:16px}

.cl-first .cl-grid{grid-template-columns:minmax(0,1fr);row-gap:32px}
.cl-first .lb{margin-bottom:0}
.cl-first h2{font-size:44px}

.cl-classes .cl-head{margin-bottom:40px}
.cl-classes .cl-tiles{grid-template-columns:minmax(0,1fr);gap:48px}
.cl-classes .cl-tile>img,.cl-classes .cl-tile-blank,.cl-classes .cl-tile.cl-sk{height:260px}
.cl-classes .cl-tile-words .d{font-size:48px}

.cl-tt .cl-in{display:block}
.cl-tt .cl-in>.cl-head{margin-bottom:22px}
.cl-tt .cl-in>.cl-days{gap:14px;overflow-x:auto;margin:0 -20px 18px;padding:0 20px}
.cl-tt .cl-filters{gap:16px;margin:0 -20px 18px;padding:0 20px 6px}
.cl-tt .cl-row{grid-template-columns:96px minmax(0,1fr);gap:4px 14px;align-items:start;padding:20px 12px;margin:0 -12px}
.cl-tt .cl-t{font-size:40px}
.cl-tt .cl-what{gap:4px}
.cl-tt h3{font-size:26px;line-height:1.05}
.cl-tt .cl-coach,.cl-tt .cl-desk-tag,.cl-tt .cl-wait-line{display:none}
.cl-tt .cl-coach-phone{display:block;font-size:14px;color:var(--mut)}
.cl-tt .cl-phone-only-tag{display:contents}
.cl-tt .cl-state{grid-column:1;align-self:center;margin-top:12px}
.cl-tt .cl-act{grid-column:2;align-self:center;margin-top:12px}

.cl-batches .cl-head{gap:16px;margin-bottom:32px}
.cl-batches .cl-cards{grid-template-columns:minmax(0,1fr)}
.cl-batches .cl-bcard{padding:28px 0;border-left:0;border-top:1px solid var(--rule)}
.cl-batches .cl-btime{font-size:56px}
.cl-batches h3{font-size:30px}

.cl-plans .cl-head{gap:16px;margin-bottom:36px}
.cl-plans .cl-pcards{grid-template-columns:minmax(0,1fr);gap:20px}
.cl-plans .cl-pcard{padding:32px 22px}
.cl-plans .cl-pcard h3{font-size:42px}
.cl-plans .cl-price{font-size:44px}
.cl-plans.cl-after-plans{padding-top:40px}
.cl-plans .cl-packs{display:block}
.cl-plans .cl-packs-head{padding:20px 0 8px}
.cl-plans .cl-pack{padding:20px 0;border-left:0;border-top:1px solid var(--rule)}
.cl-plans .cl-pack .d{font-size:28px}

.cl-coaches .cl-h2{margin-bottom:32px}
.cl-coaches .cl-cgrid{display:flex;flex-direction:column;gap:36px;align-items:stretch}
.cl-coaches .cl-cfig{order:-1}
.cl-coaches .cl-pic{height:440px}
.cl-coaches .cl-bio{font-size:26px}
.cl-coaches .cl-cn{padding:10px 0}
.cl-coaches .cl-cn .d{font-size:36px}

.cl-numbers.cl-pad{padding-top:64px;padding-bottom:64px}
.cl-numbers .cl-ngrid{grid-template-columns:minmax(0,1fr)}
.cl-numbers .cl-n{padding:24px 0;border-left:0;border-top:1px solid var(--rule)}
.cl-numbers .cl-n .d{font-size:96px}

.cl.cl-room{padding:12px 0}
.cl-room .cl-rgrid,.cl-room .cl-rgrid:not(:has(>li:nth-child(4))){grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none;grid-auto-flow:row;gap:6px}
.cl-room .cl-rgrid>li:nth-child(n){grid-column:auto;grid-row:auto;height:220px}
.cl-room .cl-rgrid>li:nth-child(1){grid-column:1/3;height:240px}
.cl-room .cl-rgrid:has(>li:nth-child(4))>li:nth-child(2){grid-column:1/3;height:240px;order:1}
.cl-room .cl-head{padding:18px 20px 6px;flex-direction:row}

.cl-members .cl-in>blockquote{margin:32px 0 40px}
.cl-members .cl-lead{font-size:42px}
.cl-members .cl-mgrid{grid-template-columns:minmax(0,1fr);gap:28px}
.cl-members .cl-mgrid p{font-size:24px}

.cl-visit .cl-vgrid{display:flex;flex-direction:column;align-items:stretch;gap:36px}
.cl-visit .cl-map{height:360px}

.cl-faq .cl-fgrid{display:flex;flex-direction:column;gap:28px}
.cl-faq summary{min-height:72px;font-size:24px}

.cl.cl-close{height:640px}
.cl-close .cl-close-img{object-position:35% 50%}
.cl-close .cl-close-body{left:20px;right:20px;bottom:44px;flex-direction:column;align-items:stretch;gap:24px}
.cl-close h2{font-size:64px}
}
@media (min-width: 1024px) and (max-width: 1279.98px){
.cl.cl-pad{padding:104px 48px}
.cl .cl-h2{font-size:80px}
.cl-hero .cl-hero-body,.cl-close .cl-close-body{left:48px;right:48px}
.cl-hero .cl-hero-h{font-size:150px}
.cl-first h2{font-size:68px}
.cl-first .cl-grid{column-gap:56px}
.cl-coaches .cl-cgrid,.cl-visit .cl-vgrid,.cl-faq .cl-fgrid{gap:56px}
.cl-tt .cl-row{grid-template-columns:130px minmax(0,1fr) 170px 150px 150px;gap:16px}
.cl-tt .cl-t{font-size:46px}
.cl-batches .cl-btime{font-size:68px}
.cl-plans .cl-pcard{padding:40px 28px}
.cl-plans .cl-packs{display:block}
.cl-plans .cl-pack{border-left:0;border-top:1px solid var(--rule);padding:20px 0}
.cl-coaches .cl-cn .d{font-size:52px}
.cl-numbers .cl-n .d{font-size:120px}
.cl-members .cl-lead{font-size:72px}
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
