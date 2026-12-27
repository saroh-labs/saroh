/**
 * Ring's own sheet (DEC-317, owner 22 Dec 2026: "match the designs with the
 * built ones"): the board's CSS (`FD-VT-Ring-Desk/Phone.dc.html`) ported
 * rule for rule, scoped to the look's sections (`.rg`).
 *
 * COLOURS ARE THE BUSINESS'S, NEVER FIXED. The board's ink and bone are
 * the palette's page ground and text; its red fill under white words is
 * the closing band's pair, and its brighter red for words on the ink is
 * the accent; all taken once at the root (`ringRoot`). Unlike Ironworks, a Ring section's ground is its own, as
 * its board draws it (the week, memberships, the gym and the visit on
 * bone; the rest on ink; the first round on red), not every second one:
 * a section sets `--bgc`/`--fgc` and everything in it reads those.
 *
 * The desk board is 1440 wide and the phone board 390: below 1024px the
 * phone's sizes and stacking apply. Motion follows the board's, only under
 * `prefers-reduced-motion: no-preference`, and never hides content: an
 * entrance moves or scales (no fade, nothing waits for a scroll, the strip
 * of classes stands still).
 */

import { LOOKS } from "@saroh/block-contract";

import { stripRun, stripSlide } from "../strip";

/** Written at the root, where `--site-*` are the palette's own. */
export function ringRoot(at: string): string {
    return `
            ${at} {
                --rg-ink: hsl(var(--site-bg));
                --rg-bone: hsl(var(--site-fg));
                --rg-red: hsl(var(--site-cta-bg));
                --rg-red-fg: hsl(var(--site-cta-fg));
                --rg-hot: hsl(var(--site-accent));
                --rg-body: hsl(var(--site-body));
                --rg-line: hsl(var(--site-border));
                --rg-surface: hsl(var(--site-surface));
                --rg-paper: #fff;
                counter-reset: rg-round;
            }
            /* The board's white cards on bone: the text colour pushed to its
               own end, so a light page with dark words gets dark cards. */
            @supports (color: hsl(from red h s l)) {
                ${at} {
                    --rg-paper: hsl(from hsl(var(--site-fg)) h s calc(l + (l - 50) * 4));
                }
            }`;
}

const PHONE = "@media (max-width: 1023.98px)";

/** The gym looks' own motion (`LOOKS.<id>.motion`): how long a move may take. */
const M = LOOKS.ring.motion;

/**
 * The house header and footer (menu sheet, account, bag kept) in the
 * board's dress: over the photo, the name in the display face behind its
 * red disc, the menu in small capitals, the main button the red pill. The
 * footer's name as the board's, its column heads in the red.
 */
export function ringChrome(at: string): string {
    const m = `${at} [data-site-menu-panel]`;
    return `
            /* The phone menu (board 14's sheet): the red, the name left and
               its close right, the pages set huge over hairlines, then the
               main button in ink. It serves up to the desk's menu row. */
            ${m} {
                background: var(--rg-red);
                color: var(--rg-red-fg);
                padding: 14px 20px 28px;
                --site-fg: 0 0% 100%;
                --site-body: 0 0% 100%;
                --site-muted: 0 0% 100%;
                --site-border: 0 0% 100%;
            }
            ${m} > div:first-child {
                flex-direction: row-reverse;
                padding: 0;
            }
            ${m} > div:first-child > span {
                display: none;
            }
            ${m} > div:first-child > button {
                width: 44px;
                height: 44px;
                border: 1.5px solid currentColor;
            }
            ${m} > div:first-child > a {
                font: 800 30px/0.88 var(--site-font-heading);
                font-stretch: 75%;
                letter-spacing: -0.02em;
                text-transform: uppercase;
            }
            ${m} > nav {
                margin-top: 40px;
                padding: 0;
                border-top: 0;
            }
            ${m} > nav a {
                padding: 10px 0;
                border-bottom: 2px solid rgb(255 255 255 / 0.35);
                font: 800 64px/0.88 var(--site-font-heading);
                font-stretch: 75%;
                letter-spacing: -0.02em;
                text-transform: uppercase;
            }
            ${m} > nav a svg {
                display: none;
            }
            ${m} > div:not(:first-child) {
                padding-inline: 0;
            }
            ${m} > div:last-child > a {
                min-height: 52px;
                border: 2px solid var(--rg-ink);
                border-radius: 999px;
                background: var(--rg-ink);
                color: #fff;
                font: 800 15px/1 var(--site-font-body);
                letter-spacing: 0.06em;
                text-transform: uppercase;
            }
            @media (min-width: 700px) and (max-width: 1023.98px) {
                ${m} {
                    display: flex;
                }
            }`;
}

const NOISE = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .275 0'/></filter><rect width='220' height='220' filter='url(%23n)'/></svg>")`;

const BODY = "var(--site-font-body)";

const RULES = `
.rg{
  --bgc:var(--rg-ink);--fgc:var(--rg-bone);--mk:var(--rg-body);--card:var(--rg-surface);--focus:var(--rg-hot);
  --rule:color-mix(in srgb,var(--rg-ink) 87%,var(--rg-bone));
  --red-dk:color-mix(in srgb,var(--rg-red) 78%,#000);
  --bone-mk:color-mix(in srgb,var(--rg-ink) 76%,var(--rg-bone));
  position:relative;box-sizing:border-box;background:var(--bgc);color:var(--fgc);
  font:400 17px/1.5 ${BODY};text-align:left;
}
.rg.rg-tt,.rg.rg-room,.rg.rg-visit,.rg.rg-plans{--bgc:var(--rg-bone);--fgc:var(--rg-ink);--mk:var(--bone-mk);--card:var(--rg-paper);--focus:var(--rg-ink)}
.rg *,.rg *::before,.rg *::after{box-sizing:border-box}
.rg :is(h1,h2,h3,p,ul,ol,blockquote,figure){margin:0}
.rg :is(h1,h2,h3){color:inherit}
.rg a{color:inherit}
.rg .rg-in{max-width:1296px;margin:0 auto}
.rg.rg-pad{padding:100px 72px}
.rg .d{font-family:var(--site-font-heading);font-variation-settings:'opsz' 96;font-stretch:75%;font-weight:800;text-transform:uppercase;line-height:.88;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.rg :is(h1,h2).d{white-space:pre-line}
.rg .ol,.rg h2 em[data-site-em]{font-style:normal;color:transparent;-webkit-text-stroke:2px var(--fgc)}
.rg .lb{font:700 12px/1.2 ${BODY};letter-spacing:.16em;text-transform:uppercase}
.rg .mk{color:var(--mk)}
.rg .rg-ph{display:block;width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.35) brightness(.92)}
.rg .rg-pbox{position:relative;overflow:hidden;background:var(--rg-surface)}
.rg :is(.rg-pbox,.rg-tile,.rg-pic)::after,.rg.rg-close::after{content:'';position:absolute;inset:0;background-image:${NOISE};mix-blend-mode:overlay;pointer-events:none;z-index:3}
.rg .rg-scrim{position:absolute;inset:0;background:linear-gradient(180deg,transparent 40%,color-mix(in srgb,var(--rg-ink) 90%,transparent) 100%);z-index:1}
.rg .rg-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:0 24px;font:800 15px/1 ${BODY};letter-spacing:.06em;text-transform:uppercase;text-decoration:none;border:2px solid transparent;border-radius:999px;cursor:pointer;white-space:nowrap;color:inherit;background:transparent}
.rg .rg-btn:disabled,.rg .rg-btn[aria-disabled=true]{background:transparent;color:var(--mk);border-color:var(--mk);box-shadow:none;cursor:not-allowed}
.rg .rg-bv{background:var(--rg-red);color:var(--rg-red-fg);border-color:var(--rg-red)}
.rg .rg-bv:hover{background:var(--red-dk);border-color:var(--red-dk);box-shadow:0 8px 24px color-mix(in srgb,var(--rg-red) 35%,transparent)}
.rg .rg-bo{border-color:currentColor}
.rg .rg-bo:hover{background:var(--fgc);color:var(--bgc);border-color:var(--fgc)}
.rg .rg-big{min-height:60px;padding:0 32px;font-size:16px}
.rg .rg-wide{width:100%}
.rg :is(a,button,input,summary):focus-visible{outline:3px solid var(--focus);outline-offset:3px}
.rg .rg-ul{text-decoration:none;background:linear-gradient(currentColor,currentColor) 0 100%/0 2px no-repeat}
.rg .rg-ul:hover{background-size:100% 2px}
.rg .rg-tag{display:inline-flex;align-items:center;gap:6px;font:700 12px/1 ${BODY};letter-spacing:.1em;text-transform:uppercase;padding:7px 11px;border-radius:999px;border:1.5px solid currentColor}
.rg .rg-tag-full{background:var(--rg-red);color:var(--rg-red-fg);border-color:var(--rg-red)}
.rg .rg-card:hover{box-shadow:0 18px 40px rgb(0 0 0/.45)}
.rg .rg-tile{display:block;text-decoration:none;position:relative;overflow:hidden;background:var(--rg-surface)}
.rg .rg-pic{display:block;padding:0;border:0;cursor:zoom-in;width:100%;height:100%;position:relative;overflow:hidden;background:var(--rg-surface)}
.rg .rg-chip{border:2px solid var(--fgc);border-radius:999px;background:transparent;color:var(--fgc);cursor:pointer;font-family:inherit}
.rg .rg-chip[aria-selected=true]{background:var(--fgc);color:var(--bgc)}
.rg .rg-fchip{min-height:44px;padding:0 18px;border:2px solid currentColor;border-radius:999px;background:transparent;color:inherit;cursor:pointer;font:800 13px/1 ${BODY};letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}
.rg .rg-fchip:hover{background:rgb(127 127 127/.15)}
.rg .rg-fchip[aria-pressed=true]{background:var(--rg-red);color:var(--rg-red-fg);border-color:var(--rg-red)}
.rg .rg-note{padding:28px;font-size:18px;font-weight:600;background:var(--card);border-radius:28px}
.rg .rg-sk{background:color-mix(in srgb,var(--fgc) 10%,transparent)}
.rg .rg-arrowlink{font:800 14px/1 ${BODY};letter-spacing:.12em;text-transform:uppercase;display:inline-flex;gap:8px;align-items:center;min-height:44px}
.rg .rg-face{width:52px;height:52px;border-radius:999px;flex:none;display:inline-flex;align-items:center;justify-content:center;background:var(--fgc);color:var(--bgc);font:800 22px/1 var(--site-font-heading);font-stretch:75%;text-transform:uppercase}
.rg img.rg-face{padding:0;filter:grayscale(1)}

/* The round marker: its word, the count outlined, a rule to the edge. */
.rg .rg-rnd{display:flex;align-items:center;gap:14px;counter-increment:rg-round}
.rg .rg-rnd-n{font-size:84px;line-height:.8;color:transparent;-webkit-text-stroke:2px var(--fgc)}
.rg .rg-rnd-n::before{content:counter(rg-round,decimal-leading-zero)}
.rg .rg-rnd i{flex:1;height:2px;background:color-mix(in srgb,var(--fgc) 90%,transparent)}

/* Section heads: the big heading left, its line right. */
.rg .rg-head{display:flex;justify-content:space-between;align-items:flex-end;gap:32px;margin:36px 0 48px}
.rg .rg-h2{font-size:128px}
.rg .rg-head p{font-size:18px;max-width:400px}

/* 1 Hero */
.rg.rg-hero{height:940px;overflow:hidden}
.rg-hero .rg-wedge{position:absolute;right:0;top:0;width:640px;height:100%;background:var(--rg-red);clip-path:polygon(38% 0,100% 0,100% 100%,0 100%)}
.rg-hero .rg-hero-pic{position:absolute;right:120px;top:0;width:760px;height:100%;clip-path:polygon(22% 0,100% 0,78% 100%,0 100%);background:transparent}
.rg-hero .rg-hero-pic img{object-position:62% 15%}
.rg-hero .rg-hero-body{position:absolute;left:72px;top:148px;z-index:3;display:flex;flex-direction:column;gap:26px;max-width:760px}
.rg-hero h1{font-size:200px;margin-left:-6px}
.rg-hero h1 em[data-site-em]{font-style:normal;color:var(--rg-hot);-webkit-text-stroke:0}
.rg-hero .rg-hero-line{font-size:20px;max-width:500px}
.rg-hero .rg-hero-go{display:flex;gap:14px;align-items:center}
.rg-hero .rg-next{position:absolute;left:72px;bottom:40px;z-index:3;display:flex;gap:16px;align-items:center;background:var(--rg-ink);color:var(--rg-bone);border:1.5px solid var(--rg-bone);border-radius:999px;padding:10px 22px 10px 10px;text-align:left;text-decoration:none;font:600 16px/1.3 ${BODY}}
.rg-hero .rg-next-t{width:60px;height:60px;flex:none;border-radius:999px;background:var(--rg-bone);color:var(--rg-ink);display:flex;align-items:center;justify-content:center;font-size:26px}
.rg-hero .rg-next-t small{font-size:13px}
.rg-hero .rg-next-t.rg-long{font-size:18px}
.rg-hero .rg-next-words{display:flex;flex-direction:column}
.rg-hero .rg-next-phone{display:none}
.rg .rg-w{display:inline-block}

/* The classes in a still row between red dots. */
.rg.rg-strip{overflow:hidden;border-top:2px solid var(--rule);border-bottom:2px solid var(--rule);padding:20px 0;z-index:4;display:flex;align-items:center;white-space:nowrap}
.rg-strip .d{font-size:56px;padding:0 28px;flex:none}${stripRun("rg")}
.rg-strip i{width:16px;height:16px;border-radius:999px;background:var(--rg-red);flex:none}

/* 2 First round: the section the page's ink, the red cut on a slant in it. */
.rg.rg-first{padding:0}
.rg-first .rg-in{max-width:none;background:var(--rg-red);color:var(--rg-red-fg);padding:100px 72px;clip-path:polygon(0 64px,100% 0,100% calc(100% - 64px),0 100%);--focus:var(--rg-red-fg)}
.rg-first .rg-grid{max-width:1296px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:64px;align-items:center;padding:40px 0}
.rg-first h2{font-size:176px;margin-top:18px}
.rg-first .rg-side{display:flex;flex-direction:column;gap:26px}
.rg-first .rg-side>p{font-size:22px;line-height:1.45}
.rg-first ul{list-style:none;padding:0;display:flex;flex-direction:column;gap:14px;font-weight:600;font-size:18px}
.rg-first li{display:flex;gap:12px;align-items:center}
.rg-first li svg{flex:none}
.rg-first .rg-bv{background:var(--rg-ink);color:var(--rg-paper);border-color:var(--rg-ink);min-height:60px;padding:0 32px;font-size:16px}
.rg-first .rg-bv:hover{background:var(--rg-paper);color:var(--rg-ink);border-color:var(--rg-ink);box-shadow:none}

/* 3 Classes */
.rg-classes .rg-head{display:block;margin:36px 0 52px}
.rg-classes .rg-h2{font-size:168px;margin-bottom:20px}
.rg-classes .rg-head p{font-size:19px;max-width:520px}
.rg-classes .rg-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:0 -28px}
.rg-classes .rg-tile{height:560px;margin:0 -14px;clip-path:polygon(9% 0,100% 0,91% 100%,0 100%)}
.rg-classes .rg-tile:nth-child(even){margin-top:60px}
.rg-classes .rg-tile-words{position:absolute;z-index:4;left:58px;right:50px;bottom:30px;display:flex;flex-direction:column;gap:10px;color:var(--rg-bone)}
.rg-classes .rg-tile-words .d{font-size:68px}
.rg-classes .rg-tile-line{font-size:15px;font-weight:500;line-height:1.4}
.rg-classes .rg-go{display:flex;gap:8px;align-items:center;font:800 13px/1 ${BODY};letter-spacing:.12em;text-transform:uppercase;margin-top:6px}

/* 4 Timetable */
.rg-tt .rg-head{margin-bottom:44px}
.rg-tt .rg-days{display:flex;gap:8px;flex-wrap:wrap;padding-top:4px}
.rg-tt .rg-day{flex:none;width:112px;height:112px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:700 12px/1 ${BODY};letter-spacing:.12em;text-transform:uppercase}
.rg-tt .rg-day .d{font-size:44px;letter-spacing:0}
.rg-tt .rg-filters{display:flex;gap:6px;margin-top:18px;flex-wrap:wrap}
.rg-tt .rg-rows{margin-top:28px;display:flex;flex-direction:column;gap:12px}
.rg-tt .rg-row{--bgc:var(--rg-paper);--fgc:var(--rg-ink);background:var(--bgc);color:var(--fgc);border-radius:999px;display:grid;grid-template-columns:220px minmax(0,1fr) 230px 300px 210px;gap:24px;align-items:center;padding:18px 22px 18px 44px}
.rg-tt .rg-row.rg-full{--bgc:var(--rg-ink);--fgc:var(--rg-bone);--focus:var(--rg-hot)}
.rg-tt .rg-row:hover{box-shadow:inset 8px 0 0 var(--rg-red)}
.rg-tt .rg-t{font-size:80px}
.rg-tt .rg-t small{font-size:28px;margin-left:4px}
.rg-tt .rg-what{display:flex;flex-direction:column;gap:6px;align-items:flex-start}
.rg-tt h3{font:800 23px/1.1 ${BODY};text-transform:uppercase;letter-spacing:.02em}
.rg-tt .rg-what .mk{font-size:16px;color:inherit}
.rg-tt .rg-coach{display:flex;gap:12px;align-items:center;font-size:16px;font-weight:600}
.rg-tt .rg-state{display:flex;flex-direction:column;gap:6px;align-items:flex-start}
.rg-tt .rg-places{font:700 15px/1.2 ${BODY};display:flex;gap:8px;align-items:center}
.rg-tt .rg-places::before{content:'';width:10px;height:10px;border-radius:999px;background:var(--rg-red)}
.rg-tt .rg-wait-line{font-size:14px;font-weight:500}
.rg-tt .rg-act .rg-btn{min-width:200px}
.rg-tt .rg-coach-phone,.rg-tt .rg-phone-only,.rg-tt .rg-phone-only-tag{display:none}
.rg-tt .rg-rowtop,.rg-tt .rg-desk-tag{display:contents}
.rg-tt .rg-week{margin-top:26px}

/* 5 Batches */
.rg-batches .rg-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;list-style:none;padding:0;margin:0}
.rg-batches .rg-bcard{--pad:30px;background:var(--rg-surface);border-radius:28px;overflow:hidden;display:flex;flex-direction:column;gap:18px;height:100%;padding-bottom:var(--pad)}
.rg-batches .rg-bcard>*{margin-inline:var(--pad)}
.rg-batches .rg-bcard>.rg-btop{margin:0 0 12px;background:var(--rg-red);color:var(--rg-red-fg);padding:18px var(--pad);display:flex;justify-content:space-between;align-items:center;gap:12px}
.rg-batches .rg-btop>span:last-child{font:700 14px/1 ${BODY}}
.rg-batches .rg-btime{font-size:100px}
.rg-batches h3{font:800 23px/1.15 ${BODY};text-transform:uppercase}
.rg-batches .rg-bdesc{font-size:15px;margin-top:4px}
.rg-batches .rg-bmeta{font-size:15px;margin-top:18px;display:flex;flex-direction:column;gap:6px;color:inherit}
.rg-batches .rg-bmeta span{display:flex;gap:8px;align-items:center}
.rg-batches .rg-bmeta span::before{content:'';width:16px;height:16px;flex:none;background:currentColor;-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat;--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='9'/%3E%3Cpath d='M12 7v5l3 2'/%3E%3C/svg%3E")}
.rg-batches .rg-bmeta span:first-child:not(:last-child)::before{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='8' r='4'/%3E%3Cpath d='M4 21a8 8 0 0 1 16 0'/%3E%3C/svg%3E")}
.rg-batches .rg-bcard>.rg-btn{margin-top:auto;width:auto}
.rg-batches .rg-one{font:600 14px/1 ${BODY};align-self:center;min-height:44px;display:flex;align-items:center;background-color:transparent;border:0;color:inherit;cursor:pointer;padding:0}
.rg-batches .rg-bnote{margin-bottom:24px;font-size:15px}

/* 6 Numbers */
.rg.rg-numbers{padding:84px 72px;border-top:2px solid var(--rule);border-bottom:2px solid var(--rule)}
.rg-numbers .rg-ngrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:32px;list-style:none;padding:0}
.rg-numbers .rg-n{display:flex;flex-direction:column;gap:12px;min-width:0}
.rg-numbers .rg-n .d{font-size:240px;line-height:.8;color:transparent;-webkit-text-stroke:2px var(--fgc)}
.rg-numbers .rg-n .d[data-len=m]{font-size:132px;line-height:1.455}
.rg-numbers .rg-n .d[data-len=l]{font-size:56px;line-height:1;color:inherit;-webkit-text-stroke:0;margin-top:auto}
.rg-numbers .rg-n>span:last-child{font:700 16px/1.3 ${BODY};text-transform:uppercase;letter-spacing:.08em;border-top:4px solid var(--rg-red);padding-top:12px}

/* 7 Memberships and packs */
.rg-plans .rg-head p{max-width:380px}
.rg-plans .rg-seg-group{display:inline-flex;align-self:flex-start;border:2px solid var(--fgc);border-radius:999px;padding:3px}
.rg-plans .rg-seg{min-height:44px;padding:0 18px;border:0;background:transparent;color:inherit;font:800 13px/1 ${BODY};letter-spacing:.1em;text-transform:uppercase;border-radius:999px;cursor:pointer}
.rg-plans .rg-seg[aria-pressed=true]{background:var(--fgc);color:var(--bgc)}
.rg-plans .rg-pcards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;align-items:stretch;list-style:none;padding:0}
.rg-plans .rg-pcard{--bgc:var(--rg-paper);--fgc:var(--rg-ink);background:var(--bgc);color:var(--fgc);border-radius:32px;padding:36px;display:flex;flex-direction:column;gap:20px;position:relative}
.rg-plans .rg-pcard.rg-hi{--bgc:var(--rg-ink);--fgc:var(--rg-bone);--mk:var(--rg-body);--focus:var(--rg-hot);outline:4px solid var(--rg-red);outline-offset:-4px}
.rg-plans .rg-pcard .lb{padding:8px 0}
.rg-plans .rg-pcard.rg-hi .lb{background:var(--rg-red);color:var(--rg-red-fg);align-self:flex-start;padding:8px 12px;border-radius:999px}
.rg-plans .rg-pcard h3{font-size:72px}
.rg-plans .rg-pline{font-size:16px;color:var(--mk)}
.rg-plans .rg-price{display:inline-flex;align-items:baseline;gap:8px;padding:6px 14px;border:2px dashed currentColor;border-radius:999px;align-self:flex-start;flex-wrap:wrap}
.rg-plans .rg-price .d{font-size:48px}
.rg-plans .rg-price>span:last-child{font:600 15px/1 ${BODY}}
.rg-plans .rg-gst{font-size:14px;margin-top:-12px}
.rg-plans .rg-ticks{list-style:none;padding:0;display:flex;flex-direction:column;gap:10px;flex:1}
.rg-plans .rg-ticks li{display:flex;gap:10px;align-items:flex-start;font-size:16px}
.rg-plans .rg-ticks svg{flex:none;margin-top:3px}
.rg-plans .rg-pcard .rg-btn{width:100%;margin-top:auto}
.rg-plans.rg-has-packs{padding-bottom:0}
.rg-plans.rg-after-plans{padding-top:40px}
.rg-plans .rg-packs{--bgc:var(--rg-ink);--fgc:var(--rg-bone);--mk:var(--rg-body);--focus:var(--rg-hot);background:var(--bgc);color:var(--fgc);border-radius:999px;padding:22px 22px 22px 48px;display:flex;align-items:center;gap:40px}
.rg-plans .rg-packs:has(.rg-pack:nth-child(4)){border-radius:40px;flex-wrap:wrap;padding:28px 32px}
.rg-plans .rg-packs-head{flex:1;display:flex;flex-direction:column;gap:4px}
.rg-plans .rg-packs-head .d{font-size:56px}
.rg-plans .rg-packs-head>span:last-child{font-size:14px;color:var(--mk)}
.rg-plans .rg-pack{display:flex;align-items:center;justify-content:space-between;gap:16px;border-left:1px solid var(--rg-line);padding-left:32px}
.rg-plans .rg-pack .d{font-size:40px;display:block}
.rg-plans .rg-pack .mk{font-size:14px;margin-top:2px}
.rg-plans .rg-pack-price{font-weight:700;font-size:15px}

/* 8 Coaches */
.rg-coaches h2{margin:36px 0 56px}
.rg-coaches .rg-cgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px;align-items:start;list-style:none;padding:0}
.rg-coaches .rg-cgrid>li:nth-child(3n+2){margin-top:120px}
.rg-coaches .rg-cgrid>li:nth-child(3n){margin-top:40px}
.rg-coaches .rg-coach{display:block;background:transparent;border:0;padding:0;color:inherit;text-align:left;width:100%;font:inherit}
.rg-coaches button.rg-coach{cursor:pointer}
.rg-coaches .rg-coach .rg-pbox{display:block;height:540px}
.rg-coaches .rg-coach img{object-position:50% 30%}
.rg-coaches li:nth-child(2) .rg-coach img{object-position:50% 25%}
.rg-coaches li:nth-child(3) .rg-coach img{object-position:45% 30%}
.rg-coaches .rg-slab{display:block;background:var(--rg-red);color:var(--rg-red-fg);padding:20px 24px;margin:-48px 0 0 28px;position:relative;z-index:4}
.rg-coaches .rg-slab .d{font-size:64px;display:block}
.rg-coaches .rg-slab>span:last-child{display:block;font-size:15px;line-height:17px;font-weight:600;margin-top:6px}
.rg-coaches .rg-cgo{margin-top:56px;display:flex;gap:12px}

/* 9 The gym */
.rg.rg-room{overflow:hidden}
.rg-room .rg-head{display:block;margin:0 0 52px}
.rg-room .rg-rgrid{position:relative;height:880px;list-style:none;padding:0}
.rg-room .rg-rgrid::before{content:'';position:absolute;left:-72px;top:90px;width:620px;height:560px;background:var(--rg-red)}
.rg-room .rg-rgrid::after{content:'';position:absolute;right:-72px;top:380px;width:420px;height:500px;background:var(--rg-ink)}
.rg-room .rg-rgrid>li{position:absolute;z-index:1}
.rg-room .rg-rgrid img{object-position:50% 40%}
.rg-room .rg-rgrid li:nth-child(3) img{object-position:60% 40%}
.rg-room .rg-rgrid li:nth-child(4) img{object-position:50% 30%}
.rg-classes .rg-tile img{object-position:50% 30%}
.rg-classes .rg-tile:nth-child(3) img{object-position:45% 40%}
.rg-classes .rg-tile:nth-child(4) img{object-position:50% 35%}
.rg-room .rg-rgrid>li:nth-child(1){left:0;top:0;width:49.383%;height:520px}
.rg-room .rg-rgrid>li:nth-child(2){left:52.469%;top:0;width:47.531%;height:330px}
.rg-room .rg-rgrid>li:nth-child(3){left:52.469%;top:370px;width:23.148%;height:420px}
.rg-room .rg-rgrid>li:nth-child(4){left:78.395%;top:370px;width:21.605%;height:420px}
.rg-room .rg-rgrid>li:nth-child(5){left:9.259%;top:560px;width:40.123%;height:320px}

/* 10 Members: the lead quote under its red mark, two more beside it. */
.rg-members .rg-in{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:64px;align-items:end}
.rg-members .rg-lbh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.rg-members blockquote{margin:0}
.rg-members .rg-in>blockquote::before{content:'\\201C';display:block;color:var(--rg-hot);font:800 220px/.6 var(--site-font-heading);font-variation-settings:'opsz' 96;font-stretch:75%;letter-spacing:-.02em;height:110px}
.rg-members .rg-lead{font-size:92px;line-height:.92}
.rg-members .rg-lead>span{display:none}
.rg-members .rg-in>blockquote>footer{margin-top:24px;display:flex;gap:14px;align-items:center;font:700 16px/1.3 ${BODY}}
.rg-members .rg-mono{width:56px;height:56px;border-radius:999px;flex:none;display:inline-flex;align-items:center;justify-content:center;background:var(--fgc);color:var(--bgc);font:800 22px/1 var(--site-font-heading);font-stretch:75%;text-transform:uppercase}
.rg-members .rg-mgrid{display:flex;flex-direction:column;gap:28px}
.rg-members .rg-mgrid blockquote{border-top:4px solid var(--rg-red);padding-top:18px}
.rg-members .rg-mgrid p{font:600 22px/1.4 ${BODY}}
.rg-members .rg-mgrid footer{margin-top:12px;font:700 15px/1.3 ${BODY}}

/* 11 Find the ring */
.rg-visit .rg-vgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:64px;align-items:start}
.rg-visit .rg-vside{display:flex;flex-direction:column;gap:22px}
.rg-visit .rg-addr{font-size:19px;white-space:pre-line}
.rg-visit table{border-collapse:collapse;width:100%;font-size:16px}
.rg-visit caption{text-align:left;padding-bottom:10px}
.rg-visit td{padding:10px 14px;border-top:1px solid color-mix(in srgb,var(--fgc) 16%,var(--bgc))}
.rg-visit td+td{text-align:right;font-variant-numeric:normal}
.rg-visit tr[aria-current] td{background:var(--fgc);color:var(--bgc);font-weight:800}
.rg-visit tr[aria-current] td:first-child{border-radius:999px 0 0 999px}
.rg-visit tr[aria-current] td:last-child{border-radius:0 999px 999px 0}
.rg-visit .rg-vgo{display:flex;gap:10px;flex-wrap:wrap}
.rg-visit .rg-map{--grid:color-mix(in srgb,var(--rg-bone) 86%,var(--rg-ink));--road:color-mix(in srgb,var(--rg-bone) 81%,var(--rg-ink));display:block;position:relative;height:600px;border-radius:40px;overflow:hidden;text-decoration:none;background:color-mix(in srgb,var(--rg-bone) 92%,var(--rg-ink));background-image:linear-gradient(var(--grid) 2px,transparent 2px),linear-gradient(90deg,var(--grid) 2px,transparent 2px);background-size:56px 56px}
.rg-visit .rg-map::before,.rg-visit .rg-map::after{content:none}
.rg-visit .rg-map:hover{box-shadow:0 18px 40px rgb(0 0 0/.45)}
.rg-visit .rg-pin svg{width:30px;height:30px}
.rg-visit .rg-road1{position:absolute;left:-10%;right:-10%;top:52%;height:20px;background:var(--road);rotate:-12deg}
.rg-visit .rg-road2{position:absolute;top:-10%;bottom:-10%;left:38%;width:16px;background:var(--road);rotate:8deg}
.rg-visit .rg-pin{position:absolute;left:50%;top:44%;translate:-50% -50%;display:flex;flex-direction:column;align-items:center;gap:8px}
.rg-visit .rg-pin>span:first-child{width:64px;height:64px;border-radius:999px;background:var(--rg-red);color:var(--rg-red-fg);display:flex;align-items:center;justify-content:center}
.rg-visit .rg-pin .lb{background:var(--rg-ink);color:var(--rg-bone);padding:6px 10px;border-radius:999px}
.rg-visit .rg-map .rg-go{position:absolute;left:16px;bottom:16px;font-size:13px;font-weight:600;background:var(--rg-ink);color:var(--rg-bone);padding:6px 10px;border-radius:999px}

/* 12 Questions */
.rg-faq .rg-fgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:64px}
.rg-faq .rg-flist{display:flex;flex-direction:column;gap:12px}
.rg-faq details{background:var(--rg-surface);border-radius:24px;padding:0 28px}
.rg-faq summary{list-style:none;width:100%;min-height:72px;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:18px 0;font:800 22px/1.2 ${BODY};text-transform:uppercase;letter-spacing:.01em;cursor:pointer}
.rg-faq summary::-webkit-details-marker{display:none}
.rg-faq summary svg{flex:none;width:40px;height:40px;padding:8px;border-radius:999px;border:2px solid var(--fgc);color:var(--rg-paper)}
.rg-faq details[open] summary svg{background:var(--rg-red);border-color:var(--rg-red);color:var(--rg-red-fg);rotate:180deg}
.rg-faq details p{font-size:19px;padding:0 0 24px;max-width:720px}
.rg-faq .rg-ask{margin-top:16px;font-size:17px}

/* 13 Closing */
.rg.rg-close{height:720px;overflow:hidden}
.rg-close .rg-close-img{position:absolute;inset:0;object-position:50% 30%}
.rg-close .rg-wash{position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,color-mix(in srgb,var(--rg-ink) 35%,transparent) 0%,color-mix(in srgb,var(--rg-ink) 90%,transparent) 78%)}
.rg.rg-close::before{content:'';position:absolute;z-index:2;left:0;bottom:0;width:820px;height:330px;background:var(--rg-red);clip-path:polygon(0 0,86% 0,100% 100%,0 100%)}
.rg-close .rg-close-body{position:absolute;z-index:4;left:72px;right:72px;bottom:72px;display:flex;flex-direction:column;gap:28px}
.rg-close h2{font-size:216px}
.rg-close .rg-close-go{display:flex;gap:12px}
.rg-close .rg-btn{min-height:60px;padding:0 32px}
.rg-close .rg-bv{background:var(--rg-ink);color:var(--rg-paper);border-color:var(--rg-paper)}
.rg-close .rg-bv:hover{background:var(--rg-paper);color:var(--rg-ink);box-shadow:none}
.rg-close .rg-bo{color:var(--rg-paper)}

/* Motion: the board's, only for a visitor who has not asked for less,
   and never hiding anything: entrances move, nothing fades or waits for
   a scroll. */
@keyframes rg-rise{from{transform:translateY(.35em)}}
@keyframes rg-lift{from{transform:translateY(8px)}}
@media (prefers-reduced-motion: no-preference){
${stripSlide("rg")}
.rg .rg-w{animation:rg-rise ${M.ceiling}ms cubic-bezier(.2,.8,.2,1) both}
.rg .rg-fd{animation:rg-lift ${M.ceiling}ms .2s ease-out both}
.rg .rg-btn{transition:background-color .18s,color .18s,transform .12s,box-shadow .18s}
.rg .rg-btn:active{transform:scale(.98)}
.rg .rg-ul{transition:background-size ${M.slow}ms ease}
.rg .rg-card{transition:transform .2s,box-shadow .2s}
.rg .rg-card:hover{transform:translateY(-6px)}
.rg .rg-tile::before{content:'';position:absolute;inset:0;background:var(--rg-red);mix-blend-mode:multiply;transform:translateX(-101%);transition:transform ${M.ceiling}ms cubic-bezier(.2,.8,.2,1);z-index:2;pointer-events:none}
.rg .rg-tile:hover::before,.rg .rg-tile:focus-visible::before{transform:translateX(0)}
.rg .rg-tile .rg-go{transition:gap .2s}
.rg .rg-tile:hover .rg-go{gap:14px}
.rg .rg-tile img,.rg .rg-pic img,.rg .rg-coach img{transition:transform ${M.ceiling}ms cubic-bezier(.2,.7,.2,1)}
.rg .rg-tile:hover img,.rg .rg-pic:hover img,.rg .rg-coach:hover img{transform:scale(1.04)}
.rg .rg-chip{transition:background-color .15s,color .15s,transform .15s}
.rg .rg-chip:hover{transform:translateY(-2px)}
.rg-tt .rg-row{transition:transform .18s,box-shadow .18s}
.rg-tt .rg-row:hover{transform:translateX(6px)}
.rg-coaches .rg-slab{transition:transform ${M.slow}ms cubic-bezier(.2,.8,.2,1)}
.rg-coaches .rg-coach:hover .rg-slab{transform:translateX(12px)}
.rg-faq summary svg{transition:background-color .2s,border-color .2s,rotate ${M.slow}ms ease}
}

${PHONE}{
.rg.rg-pad{padding:60px 20px}
.rg .rg-rnd-n{font-size:56px}
.rg .rg-head{flex-direction:column;align-items:flex-start;gap:14px;margin:24px 0 28px}
.rg .rg-h2{font-size:64px}
.rg .rg-head p{font-size:16px}

.rg.rg-hero{height:auto;padding-bottom:36px}
.rg-hero .rg-wedge{top:70px;width:200px;height:330px;clip-path:polygon(30% 0,100% 0,100% 100%,0 100%)}
.rg-hero .rg-hero-pic{position:relative;right:auto;width:auto;height:440px;clip-path:polygon(0 0,100% 0,100% 82%,0 100%)}
.rg-hero .rg-hero-pic img{object-position:58% 30%}
.rg-hero .rg-hero-body{position:relative;left:auto;top:auto;margin-top:-74px;padding:0 20px;gap:18px;max-width:none}
.rg-hero h1{font-size:96px;margin-left:0}
/* A merchant's long word wraps in any heading: the page never slides sideways. */
.rg h2{max-width:100%;overflow-wrap:anywhere;hyphens:auto}
/* A long headline or word is set smaller and wraps: never cut off. */
.rg-hero .rg-w{max-width:100%;overflow-wrap:anywhere}
.rg-hero .rg-w[data-len=m]{font-size:min(80px,20vw)}
.rg-hero .rg-w[data-len=l]{font-size:60px}
/* The board stacks the red words one to a line on a phone. */
.rg-hero h1 em[data-site-em]{word-spacing:100vw}
.rg-hero .rg-hero-body>.lb{display:none}
.rg-hero .rg-hero-line{font-size:17px;max-width:none}
.rg-hero .rg-hero-go{flex-direction:column;align-items:stretch;gap:10px}
.rg-hero .rg-hero-go .rg-btn{width:100%;min-height:52px;padding:0 24px;font-size:15px}
.rg-hero .rg-next{display:none}
.rg-hero .rg-next-phone{display:flex;min-height:44px;margin:-12px 0;font:600 14px/1.3 ${BODY};gap:8px;align-items:center;color:inherit;text-decoration:none}

.rg.rg-strip{padding:14px 0}
.rg-strip .d{font-size:36px;padding:0 18px}
.rg-strip i{width:12px;height:12px}

.rg.rg-first{padding:0}
.rg-first .rg-in{padding:60px 20px;clip-path:polygon(0 28px,100% 0,100% calc(100% - 28px),0 100%)}
.rg-first .rg-grid{grid-template-columns:minmax(0,1fr);gap:22px;padding:20px 0}
.rg-first .rg-grid>div:first-child{display:flex;flex-direction:column;gap:22px}
.rg-first h2{font-size:84px;margin-top:0}
.rg-first .rg-side{gap:22px}
.rg-first .rg-side>p{font-size:18px;line-height:1.5}
.rg-first ul{gap:12px;font-size:17px}
.rg-first li{gap:10px;align-items:flex-start}
.rg-first li svg{margin-top:2px}
.rg-first .rg-bv{width:100%;min-height:52px;padding:0 24px;font-size:15px}

.rg-classes .rg-head{margin:24px 0 28px}
.rg-classes .rg-h2{font-size:80px;margin-bottom:14px}
.rg-classes .rg-head p{font-size:17px}
.rg-classes .rg-tiles{display:flex;flex-direction:column;gap:12px;margin:0}
.rg-classes .rg-tile{height:210px;margin:0;clip-path:polygon(0 0,100% 6%,100% 100%,0 94%)}
.rg-classes .rg-tile:nth-child(even){margin-top:0;clip-path:polygon(0 6%,100% 0,100% 94%,0 100%)}
.rg-classes .rg-tile-words{left:18px;right:18px;bottom:24px;gap:6px}
.rg-classes .rg-tile-words .d{font-size:56px}
.rg-classes .rg-tile-line{line-height:1.5}
.rg-classes .rg-go{display:none}

.rg-tt .rg-head{margin-bottom:28px}
.rg-tt .rg-days{flex-wrap:nowrap;overflow-x:auto;margin-right:-20px;padding:4px 20px 6px 2px}
.rg-tt .rg-day{width:66px;height:66px;font-size:11px}
.rg-tt .rg-day .d{font-size:28px}
.rg-tt .rg-filters{flex-wrap:nowrap;overflow-x:auto;margin-top:14px;margin-right:-20px;padding:2px 20px 6px 2px}
.rg-tt .rg-rows{margin-top:18px;gap:10px}
.rg-tt .rg-row{border-radius:20px;padding:18px;display:flex;flex-direction:column;align-items:stretch;gap:12px}
.rg-tt .rg-rowtop{display:flex;gap:14px;align-items:flex-start}
.rg-tt .rg-t{font-size:52px;flex:none;width:112px}
.rg-tt .rg-t small{font-size:18px;margin-left:3px}
.rg-tt .rg-what{gap:4px;padding-top:2px}
.rg-tt h3{font-size:18px;line-height:1.15}
.rg-tt .rg-what .mk{font-size:14px}
.rg-tt .rg-coach{display:none}
.rg-tt .rg-coach-phone{display:flex;gap:8px;align-items:center;font-size:14px;font-weight:600}
.rg-tt .rg-coach-phone .rg-face{width:28px;height:28px;font-size:14px}
.rg-tt .rg-state{flex-direction:row;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.rg-tt .rg-act .rg-btn{width:100%;min-width:0}
.rg-tt .rg-act:empty{display:none}
.rg-tt .rg-wait-line{display:none}
.rg-tt .rg-phone-only{display:block;font:600 14px/1.3 ${BODY}}
.rg-tt .rg-desk-tag{display:none}
.rg-tt .rg-phone-only-tag{display:contents}

.rg-batches .rg-cards{grid-template-columns:minmax(0,1fr);gap:14px}
.rg-batches .rg-bcard{--pad:22px;gap:14px}
.rg-batches .rg-bcard>.rg-btop{padding-block:14px;margin-bottom:8px}
.rg-batches .rg-bmeta{margin-top:14px}
.rg-batches .rg-btime{font-size:72px}
.rg-batches h3{font-size:20px}

.rg.rg-numbers{padding:44px 20px}
.rg-numbers .rg-ngrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 16px}
.rg-numbers .rg-n .d{font-size:120px}
.rg-numbers .rg-n .d[data-len=m]{font-size:72px;line-height:1.333}
.rg-numbers .rg-n .d[data-len=l]{font-size:32px}
.rg-numbers .rg-n>span:last-child{font-size:14px}

.rg-plans .rg-pcards{grid-template-columns:minmax(0,1fr);gap:14px}
.rg-plans .rg-pcard{padding:24px}
.rg-plans .rg-pcard h3{font-size:56px}
.rg-plans .rg-price .d{font-size:40px}
.rg-plans.rg-after-plans{padding-top:20px}
.rg-plans .rg-packs,.rg-plans .rg-packs:has(.rg-pack:nth-child(4)){border-radius:28px;padding:22px;flex-direction:column;align-items:stretch;gap:16px;flex-wrap:nowrap}
.rg-plans .rg-packs-head .d{font-size:44px}
.rg-plans .rg-pack{border-left:0;padding-left:0;border-top:1px solid var(--rg-line);padding-top:14px}
.rg-plans .rg-pack .d{font-size:34px}
.rg-plans .rg-pack>div{min-width:0}
.rg-plans .rg-pack .rg-btn{flex:none;max-width:52%;white-space:normal;text-align:center;padding:8px 18px}

.rg-coaches h2{margin:24px 0 28px}
.rg-coaches .rg-cgrid{grid-template-columns:minmax(0,1fr);gap:28px}
.rg-coaches .rg-cgrid>li:nth-child(n){margin-top:0;padding-right:36px}
.rg-coaches .rg-cgrid>li:nth-child(even){padding-right:0;padding-left:36px}
.rg-coaches .rg-coach .rg-pbox{height:300px}
.rg-coaches .rg-slab{padding:14px 16px;margin:-28px 0 0;width:calc(100% - 24px)}
.rg-coaches .rg-slab .d{font-size:44px}
.rg-coaches .rg-slab>span:last-child{font-size:14px;line-height:16px;margin-top:4px}
.rg-coaches .rg-cgo{margin-top:32px;flex-direction:column}

.rg-room .rg-head{margin:0 0 28px}
.rg-room .rg-rgrid{height:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.rg-room .rg-rgrid::before{left:-20px;top:120px;width:70%;height:260px}
.rg-room .rg-rgrid::after{display:none}
.rg-room .rg-rgrid>li:nth-child(n){position:relative;left:auto;top:auto;width:auto;height:170px}
.rg-room .rg-rgrid>li:first-child{height:230px;grid-column:span 2}

.rg-members .rg-in{display:block}
.rg-members .rg-in>blockquote::before{font-size:120px;height:60px}
.rg-members .rg-lead{font-size:50px}
.rg-members .rg-mgrid{margin-top:40px}
.rg-members .rg-mgrid p{font-size:20px}

.rg-visit .rg-vgrid{grid-template-columns:minmax(0,1fr);gap:28px}
.rg-visit .rg-addr{font-size:17px}
.rg-visit .rg-vgo{flex-direction:column;flex-wrap:nowrap}
.rg-visit .rg-map{height:280px;border-radius:28px}

.rg-faq .rg-fgrid{grid-template-columns:minmax(0,1fr);gap:28px}
.rg-faq details{padding:0 20px}
.rg-faq summary{font-size:18px}
.rg-faq details p{font-size:17px}

.rg.rg-close{height:560px}
.rg.rg-close::before{width:300px;height:230px}
.rg-close .rg-close-body{left:20px;right:20px;bottom:36px;gap:20px}
.rg-close h2{font-size:104px}
.rg-close .rg-close-go{flex-direction:column}
}
@media (min-width: 1024px) and (max-width: 1279.98px){
.rg-tt .rg-row{grid-template-columns:150px minmax(0,1fr) 180px 190px 170px;gap:16px;padding-left:32px}
.rg-tt .rg-t{font-size:60px}
.rg-tt .rg-act .rg-btn{min-width:0;width:100%}
.rg-hero h1{font-size:150px}
.rg-hero .rg-hero-pic{right:40px}
.rg-first h2{font-size:132px}
.rg-classes h2{font-size:132px}
.rg-classes .rg-tile-words .d{font-size:52px}
.rg-close h2{font-size:170px}
.rg-numbers .rg-n .d{font-size:180px}
.rg-coaches .rg-slab .d{font-size:48px}
.rg-plans .rg-pcard h3{font-size:56px}
.rg-plans .rg-packs{border-radius:40px;flex-wrap:wrap}
}
`;

/** The account's mark before Sign in, as the board draws it. */
const USER = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='8' r='4'/%3E%3Cpath d='M4 21a8 8 0 0 1 16 0'/%3E%3C/svg%3E")`;

/** Ring's own header, footer and phone bar (`./header`, `./footer`, `../bar`). */
const CHROME = `
/* The header (board 1): over the opening photo where a page opens on one. */
.rg.rg-hd{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:20px 72px;z-index:30;color:var(--rg-bone)}
body:has([data-site-first-hero]) .rg.rg-hd{position:absolute;top:0;left:0;right:0;background:transparent}
.rg-hd .rg-hd-name{display:flex;align-items:center;gap:12px;text-decoration:none;color:inherit;min-height:44px}
.rg-hd .rg-hd-disc{flex:none;width:44px;height:44px;border-radius:999px;background:var(--rg-red);color:var(--rg-red-fg);display:flex;align-items:center;justify-content:center;font:800 22px/1 var(--site-font-heading);text-transform:uppercase}
.rg-hd .rg-hd-name img{flex:none;width:auto;height:44px;max-width:120px;object-fit:contain;border-radius:8px}
.rg-hd .rg-hd-name .d{font-size:34px;line-height:.85}
.rg-hd .rg-hd-tag{font-size:15px;letter-spacing:.14em}
.rg-hd .rg-hd-nav{display:flex;gap:32px;font:600 15px/1 ${BODY};letter-spacing:.04em;text-transform:uppercase}
.rg-hd .rg-hd-nav a{padding:14px 0 6px;color:inherit;white-space:nowrap}
.rg-hd .rg-hd-nav a[aria-current=page]{background-size:100% 2px}
.rg-hd .rg-hd-go{display:flex;align-items:center;gap:22px}
.rg-hd .rg-hd-acct :is(button,a){display:flex;gap:8px;align-items:center;height:auto;min-height:44px;padding:0;border-radius:0;background:none;color:inherit;font:700 15px/1 ${BODY};text-decoration:none}
.rg-hd .rg-hd-acct button::before{content:"";width:18px;height:18px;background:currentColor;-webkit-mask:${USER} center/contain no-repeat;mask:${USER} center/contain no-repeat}
.rg-hd [data-site-menu-button]{display:none}
/* The footer (board 14). */
.rg.rg-foot{padding:80px 72px 48px}
.rg-foot .rg-foot-grid{display:grid;grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr));gap:48px}
.rg-foot .rg-foot-lead{display:flex;flex-direction:column;gap:12px}
.rg-foot .rg-foot-lead .d{font-size:112px}
.rg-foot .rg-foot-grid>:not(.rg-foot-lead) .lb{color:var(--rg-hot)}
.rg-foot h2.lb{margin:0;display:block;line-height:25.5px}
.rg-foot ul{list-style:none;padding:0;margin:14px 0 0;display:flex;flex-direction:column;gap:2px}
.rg-foot ul+ul,.rg-foot nav+ul{margin-top:2px}
.rg-foot ul a{display:inline-flex;align-items:center;min-height:36px;font-size:16px;color:inherit}
.rg-foot .rg-foot-end{display:flex;flex-wrap:wrap;gap:4px 20px;align-items:center;font-size:13px;margin:40px 0 0;border-top:1px solid var(--rg-line);padding-top:20px}
.rg-foot .rg-foot-end :is(a,button){color:inherit}
.rg-foot .rg-foot-owner{font-size:13px;margin-top:8px}
/* A finger gets 44px on the links the board draws at 36. */
@media (pointer:coarse){.rg-foot ul a,.rg-hd .rg-hd-nav a{min-height:44px}.rg-hd .rg-hd-nav a{display:inline-flex;align-items:center}}
/* The phone's bar (board 14): the next class beside Book, in a pill. */
.rg.rg-bar{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));align-items:center;gap:12px;padding:8px 8px 8px 22px;background:var(--rg-ink);color:var(--rg-bone);border:1.5px solid var(--rg-line);border-radius:999px;box-shadow:0 10px 30px rgb(0 0 0 / .5)}
.rg-bar .rg-bar-next{flex:1;min-width:0}
.rg-bar .rg-bar-next{font:400 17px/1.5 ${BODY}}
.rg-bar .rg-bar-next .lb{font-size:10px;color:var(--rg-hot)}
.rg-bar .rg-bar-next p{margin:3px 0 0;font:700 14px/1.25 ${BODY};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rg-bar .rg-btn{flex:none}
.rg-bar .rg-btn:only-child{flex:1}
@media (max-width:699.98px){.rg.rg-bar{display:flex}}
${PHONE}{
.rg.rg-hd{padding:12px 20px}
body:has([data-site-first-hero]) .rg.rg-hd{background:linear-gradient(180deg,color-mix(in srgb,var(--rg-ink) 85%,transparent),transparent)}
.rg-hd .rg-hd-name{gap:8px}
.rg-hd .rg-hd-disc{width:30px;height:30px;font-size:15px}
.rg-hd .rg-hd-name img{height:30px}
.rg-hd .rg-hd-name .d{font-size:24px;line-height:.9}
.rg-hd .rg-hd-tag{font-size:13px;letter-spacing:.12em}
.rg-hd [data-site-wordmark-town]{display:none}
.rg-hd .rg-hd-nav,.rg-hd [data-site-header-action]{display:none}
.rg-hd .rg-hd-go{gap:4px}
.rg-hd .rg-hd-acct :is(button,a){padding:0 10px;font-size:14px}
.rg-hd .rg-hd-acct button::before{content:none}
.rg-hd [data-site-menu-button]{display:inline-flex;width:48px;height:48px;border-radius:999px;background:transparent;color:inherit;border:1.5px solid color-mix(in srgb,var(--rg-bone) 60%,transparent)}
.rg.rg-foot{padding:56px 20px calc(120px + env(safe-area-inset-bottom))}
.rg-foot .rg-foot-grid{display:flex;flex-direction:column;gap:32px}
.rg-foot .rg-foot-lead .d{font-size:72px}
}
`;

/**
 * The sheet, every selector led by \`.rg.rg\` (a section's own class, twice):
 * it outranks the look's dress rules for the house blocks
 * (\`:root [data-site-section] h2\`), which it replaces here.
 */
export const RING_CSS = (RULES + CHROME)
    .replace(/\.rg(?![-\w])/g, ".rg.rg")
    .replace(/(^|[\n},])(\s*)\.rg-/g, "$1$2.rg.rg.rg-");
