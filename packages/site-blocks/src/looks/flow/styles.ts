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
    return `
            ${h}[data-site-header-layout="overPhoto"] {
                background: transparent;
                background-image: none;
                border-bottom: 0;
            }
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
            @media (min-width: 1024px) {
                ${h} > div {
                    padding: 28px max(64px, calc(50% - 656px));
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
                padding: 48px 0 40px;
                border-top: 0;
            }
            ${f} > div {
                max-width: none;
                padding-inline: max(20px, calc(50% - 656px));
            }
            ${f} [data-site-footer-name] {
                font-size: 40px;
                font-weight: 300;
                letter-spacing: -0.025em;
                line-height: 1;
            }
            ${f} [data-site-footer-name] + p {
                margin-top: -2px;
                font-size: 16px;
                line-height: 1.55;
                color: var(--fl-dmut);
            }
            @media (min-width: 1024px) {
                ${f} {
                    padding: 72px 0 48px;
                }
                ${f} > div {
                    padding-inline: max(64px, calc(50% - 656px));
                }
                ${f} [data-site-footer-name] {
                    font-size: 56px;
                }
                ${f} [data-site-footer-name] + p {
                    font-size: 17px;
                }
            }`;
}

const RULES = `
.fl{
  position:relative;box-sizing:border-box;background:var(--fl-paper);color:var(--fl-ink);
  font:400 17px/1.55 var(--site-font-body);text-align:left;
}
.fl *,.fl *::before,.fl *::after{box-sizing:border-box;text-wrap:wrap}
.fl :is(h1,h2,h3,p,ul,ol,blockquote,figure):not(:where(.fl-house *)){margin:0;padding:0}
.fl :is(ul,ol):not(:where(.fl-house *)){list-style:none}
.fl :is(h1,h2,h3):not(:where(.fl-house *)){color:inherit;font-size:inherit;font-weight:inherit;letter-spacing:inherit;line-height:inherit;text-transform:none}
.fl a:not(:where(.fl-house *)){color:inherit;text-decoration:none}
.fl button:not(:where(.fl-house *)){font:inherit;color:inherit;margin:0}
.fl .fl-house{margin-bottom:24px}
.fl .fl-house:empty{display:none}
.fl.fl-s{padding:128px max(64px,calc(50% - 656px))}
.fl.fl-sand{background:var(--fl-sand)}
.fl.fl-dark{background:var(--fl-ink);color:var(--fl-paper)}
.fl.fl-clay{background:var(--fl-clay);color:var(--fl-clay-fg)}
.fl .fr{font-family:var(--site-font-heading);font-optical-sizing:auto;font-weight:300;letter-spacing:-.025em}
.fl .fl-i{font-style:italic}
.fl .fl-h2{font-family:var(--site-font-heading);font-weight:300;font-size:min(96px,6.67vw);line-height:.98;letter-spacing:-.03em;text-wrap:balance;white-space:pre-line}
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
.fl .fl-chip{min-height:44px;padding:0 14px;border-radius:999px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:600 13px var(--site-font-body);cursor:pointer;white-space:nowrap;border:1.5px solid var(--fl-line);background:transparent;color:var(--fl-ink)}
.fl .fl-chip[aria-pressed=true]{border-color:var(--fl-ink);background:var(--fl-ink);color:var(--fl-paper)}
@media (hover:hover){
.fl .fl-rvl{display:none}
.fl .fl-tile:hover .fl-rvl,.fl .fl-tile:focus-visible .fl-rvl{display:flex}
.fl .fl-row:hover{background:color-mix(in srgb,var(--fl-paper) 80%,var(--fl-line))}
}

.fl.fl-hero{height:900px;color:var(--fl-paper);background:var(--fl-ink);overflow:hidden}
.fl-hero .fl-cover{object-position:center 45%}
.fl-hero .fl-wash{position:absolute;inset:0;background:linear-gradient(to top,color-mix(in srgb,var(--fl-ink) 86%,transparent) 0%,color-mix(in srgb,var(--fl-ink) 64%,transparent) 42%,color-mix(in srgb,var(--fl-ink) 12%,transparent) 70%,color-mix(in srgb,var(--fl-ink) 45%,transparent) 100%)}
.fl-hero .fl-hero-body{position:absolute;left:max(64px,calc(50% - 656px));right:max(64px,calc(50% - 656px));bottom:72px;display:flex;align-items:flex-end;justify-content:space-between;gap:48px}
.fl-hero .fl-hero-left{display:flex;flex-direction:column;gap:26px}
.fl-hero .fl-hero-eb{font:600 12px var(--site-font-body);letter-spacing:.18em;text-transform:uppercase}
.fl-hero :is(h1,h2){font-size:min(176px,12.22vw);line-height:.9;letter-spacing:-.04em;white-space:pre-line}
.fl-hero .fl-hero-side{display:flex;flex-direction:column;gap:22px;max-width:400px;flex:0 1 auto}
.fl-hero .fl-hero-side>p:first-child{font-size:19px;line-height:1.5}
.fl-hero .fl-go{display:flex;gap:12px;flex-wrap:wrap}
.fl-hero .fl-next{display:flex;align-items:center;gap:8px;font:400 14px var(--site-font-body);color:var(--fl-paper);background:color-mix(in srgb,var(--fl-paper) 14%,transparent);border:1px solid color-mix(in srgb,var(--fl-paper) 35%,transparent);border-radius:999px;padding:0 14px;min-height:44px;align-self:flex-start}
.fl.fl-strip{background:var(--fl-clay);color:var(--fl-clay-fg);padding:26px max(64px,calc(50% - 656px));display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-family:var(--site-font-heading);font-style:italic;font-weight:300;font-size:min(40px,2.78vw);line-height:1.1;letter-spacing:-.02em}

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

.fl-tt .fl-head{margin-bottom:28px}
.fl-tt .fl-ttline{margin-top:14px;max-width:520px}
.fl-tt .fl-days{display:flex;gap:10px}
.fl-tt .fl-day{min-height:68px;min-width:92px;padding:0 6px}
.fl-tt .fl-day .fr{font-size:20px;line-height:1}
.fl-tt .fl-filters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:32px}
.fl-tt .fl-filters .lb{margin-right:6px}
.fl-tt .fl-rows{border-bottom:1px solid var(--fl-line)}
.fl-tt .fl-row{display:grid;grid-template-columns:min(220px,15.28vw) minmax(0,1fr) min(260px,18.06vw) 180px;gap:min(32px,2.22vw);align-items:center;padding:26px 16px;margin:0 -16px;border-top:1px solid var(--fl-line)}
.fl-tt .fl-sk{height:125px}
.fl-tt .fl-t{font-size:min(72px,5vw);line-height:.9;font-variant-numeric:tabular-nums}
.fl-tt .fl-t span{font-size:18px;font-family:var(--site-font-body);letter-spacing:0;margin-left:6px}
.fl-tt .fl-what{display:flex;flex-direction:column;gap:8px}
.fl-tt .fl-name{font-family:var(--site-font-heading);font-weight:300;letter-spacing:-.025em;font-size:min(34px,2.36vw);line-height:1.05}
.fl-tt .fl-meta{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.fl-tt .fl-coach{display:inline-flex;align-items:center;gap:8px}
.fl-tt .fl-av{width:28px;height:28px;border-radius:50%;background:var(--fl-sand);display:flex;align-items:center;justify-content:center;font:600 12px var(--site-font-body)}
.fl-tt .fl-foot{display:contents}
.fl-tt .fl-places{font-weight:600;color:var(--fl-clay)}
.fl-tt .fl-full{font-weight:600;color:var(--fl-mut)}
.fl-tt .fl-act{justify-self:end}
.fl-tt .fl-act :is(.fl-btn,.fl-btn2){min-height:48px}
.fl-tt .fl-wait{border-color:var(--fl-clay);color:var(--fl-clay)}
.fl-tt .fl-wait:hover{background:var(--fl-clay);border-color:var(--fl-clay);color:var(--fl-clay-fg)}
.fl-tt .fl-none{padding:40px 0;border-top:1px solid var(--fl-line)}
.fl-tt .fl-none .fr{font-size:28px}
.fl-tt .fl-none .mut{margin-top:6px}
.fl-tt .fl-week{margin-top:20px}

.fl-batches .fl-bline{max-width:400px;color:var(--fl-dmut)}
.fl-batches .fl-bnote{margin-bottom:24px;color:var(--fl-dmut)}
.fl-batches .fl-bcards{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));gap:28px}
.fl-batches .fl-bcard{border:1px solid var(--fl-dline);border-radius:200px 200px 14px 14px;padding:64px min(34px,2.36vw) 32px;display:flex;flex-direction:column;gap:14px;text-align:center;align-items:center}
.fl-batches .fl-bdays{font:600 12px var(--site-font-body);letter-spacing:.16em;text-transform:uppercase;color:var(--fl-tint)}
.fl-batches .fl-bwho{display:contents}
.fl-batches h3{font-size:min(40px,2.78vw);line-height:1.05;order:1}
.fl-batches .fl-btime{font-size:min(84px,5.83vw);line-height:.9;font-style:italic;order:2}
.fl-batches .fl-bmeta{color:var(--fl-dmut);order:3}
.fl-batches .fl-bplaces{font-weight:600;color:var(--fl-tint);font-size:14px;order:4}
.fl-batches .fl-bcard>.fl-btn{width:100%;margin-top:6px;order:5}
.fl-batches .fl-one{order:6;min-height:44px;display:flex;align-items:center;font-weight:600;background-color:transparent;border:0;padding:0;cursor:pointer}

.fl.fl-plans.fl-has-packs{padding-bottom:0}
.fl.fl-packsec.fl-after-plans{padding-top:56px}
.fl-plans .fl-phead{text-align:center;margin-bottom:64px}
.fl-plans .fl-phead>p{margin:18px auto 0;max-width:520px}
.fl-plans .fl-seg{display:inline-flex;gap:4px;padding:4px;border-radius:999px;background:var(--fl-paper);border:1px solid var(--fl-line);margin-top:22px}
.fl-plans .fl-seg button{min-height:44px;padding:0 20px;border-radius:999px;border:0;background:transparent;color:var(--fl-ink);font:600 14px var(--site-font-body);cursor:pointer}
.fl-plans .fl-seg button[aria-pressed=true]{background:var(--fl-ink);color:var(--fl-paper)}
.fl-plans .fl-pcards{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));gap:28px;align-items:stretch}
.fl-plans .fl-pcard{background:var(--fl-paper);color:var(--fl-ink);border:1px solid var(--fl-line);border-radius:22px;padding:40px min(34px,2.36vw);display:flex;flex-direction:column;gap:18px;position:relative}
.fl-plans .fl-hi{background:var(--fl-ink);color:var(--fl-paper);border-color:var(--fl-ink)}
.fl-plans .fl-badge{position:absolute;top:-14px;left:34px;background:var(--fl-clay);color:var(--fl-clay-fg);font:600 12px var(--site-font-body);letter-spacing:.12em;text-transform:uppercase;padding:7px 12px;border-radius:999px}
.fl-plans h3{font-size:min(40px,2.78vw);line-height:1.05}
.fl-plans .fl-pline{color:color-mix(in srgb,currentColor 85%,transparent);margin-top:4px}
.fl-plans .fl-price{font-size:min(56px,3.89vw);line-height:1}
.fl-plans .fl-price span{font:500 16px var(--site-font-body);letter-spacing:0;margin-left:6px}
.fl-plans .fl-gst{font-size:14px;margin-top:6px;color:color-mix(in srgb,currentColor 85%,transparent)}
.fl-plans .fl-ticks{border-top:1px solid var(--fl-line);padding-top:12px}
.fl-plans .fl-hi .fl-ticks{border-color:var(--fl-dline)}
.fl-plans .fl-ticks li{display:flex;gap:10px;align-items:flex-start;padding:6px 0}
.fl-plans .fl-ticks svg{flex:none;color:var(--fl-clay)}
.fl-plans .fl-hi .fl-ticks svg{color:var(--fl-tint)}
.fl-plans .fl-pgo{margin-top:auto;display:flex;flex-direction:column}
.fl-plans .fl-hi .fl-btn2{color:var(--fl-paper);border-color:var(--fl-paper)}
.fl-plans .fl-hi :is(a,button):focus-visible{outline-color:var(--fl-paper)}
.fl-packsec .fl-packs{background:var(--fl-paper);border-radius:22px;display:grid;grid-template-columns:230px repeat(var(--n,3),minmax(0,1fr));align-items:center}
.fl.fl-packsec:not(.fl-after-plans) .fl-packs{margin-top:0}
.fl-packsec .fl-packs-head{padding:22px 28px}
.fl-packsec .fl-packs-head .fr{font-size:24px;margin-top:6px;font-style:italic}
.fl-packsec .fl-pack{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;padding:22px 28px;border-left:1px solid var(--fl-line)}
.fl-packsec .fl-pack .fr{font-size:26px;line-height:1.1;white-space:nowrap}
.fl-packsec .fl-pack .mut{font-size:14px}
.fl-packsec .fl-pack>div:last-child{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;justify-content:space-between}
.fl-packsec .fl-price{font-size:24px;white-space:nowrap}
.fl-packsec .fl-btn2{min-height:46px;padding:0 20px}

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

.fl-faq .fl-qgrid{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,7fr);gap:min(96px,6.67vw)}
.fl-faq .fl-qlist{border-bottom:1px solid var(--fl-line)}
.fl-faq details{border-top:1px solid var(--fl-line)}
.fl-faq summary{list-style:none;width:100%;min-height:92px;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 0;cursor:pointer}
.fl-faq summary::-webkit-details-marker{display:none}
.fl-faq summary .fr{font-size:32px;line-height:1.15}
.fl-faq .fl-chev{flex:none;width:44px;height:44px;border-radius:50%;border:1.5px solid var(--fl-ink);display:flex;align-items:center;justify-content:center}
.fl-faq details[open] .fl-chev svg{rotate:180deg}
.fl-faq details p{padding:0 60px 26px 0;max-width:760px;font-size:18px;white-space:pre-line}
.fl-faq .fl-ask{margin-top:22px}
.fl-faq .fl-ask a{font-weight:600;color:var(--fl-clay);display:inline-flex;align-items:center;min-height:44px}

.fl.fl-close{height:720px;color:var(--fl-paper);background:var(--fl-ink);overflow:hidden}
.fl-close .fl-cover{object-position:30% 50%}
.fl-close .fl-wash{position:absolute;inset:0;background:linear-gradient(to top,color-mix(in srgb,var(--fl-ink) 85%,transparent),color-mix(in srgb,var(--fl-ink) 45%,transparent) 60%,color-mix(in srgb,var(--fl-ink) 30%,transparent))}
.fl-close .fl-close-body{position:absolute;left:max(64px,calc(50% - 656px));right:max(64px,calc(50% - 656px));bottom:88px;display:flex;flex-direction:column;gap:24px;align-items:flex-start}
.fl-close h2{font-size:min(140px,9.72vw);line-height:.92;letter-spacing:-.04em;white-space:pre-line}
.fl-close p{font-size:20px;max-width:520px}

@media (prefers-reduced-motion: no-preference){
.fl :is(.fl-btn,.fl-btn2,.fl-chip,.fl-seg button){transition:background-color var(--site-motion-base),color var(--site-motion-base),border-color var(--site-motion-base),transform var(--site-motion-fast),box-shadow var(--site-motion-base)}
.fl :is(.fl-btn,.fl-btn2,.fl-chip,.fl-seg button):active{transform:scale(.98)}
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
.fl.fl-s{padding:72px 20px}
.fl .fl-h2{font-size:48px}
.fl .fl-btn,.fl .fl-btn2{min-height:52px}
.fl .fl-btn{padding:0 24px}
.fl .fl-btn2{padding:0 22px}
.fl .fl-head{flex-direction:column;align-items:stretch;gap:14px;margin-bottom:36px}
.fl .fl-note{font-size:17px}
.fl .fl-more{margin-bottom:-3px}

.fl.fl-hero{height:760px}
.fl-hero .fl-cover{object-position:60% 40%}
.fl-hero .fl-wash{background:linear-gradient(to top,color-mix(in srgb,var(--fl-ink) 86%,transparent) 0%,color-mix(in srgb,var(--fl-ink) 70%,transparent) 46%,color-mix(in srgb,var(--fl-ink) 12%,transparent) 72%,color-mix(in srgb,var(--fl-ink) 45%,transparent) 100%)}
.fl-hero .fl-hero-body{left:20px;right:20px;bottom:40px;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:22px}
.fl-hero .fl-hero-left{gap:18px}
.fl-hero :is(h1,h2){font-size:66px}
.fl-hero .fl-hero-side{max-width:340px}
.fl-hero .fl-hero-side>p:first-child{font-size:17px}
.fl.fl-strip{padding:18px 20px;justify-content:flex-start;gap:6px 18px;font-size:24px}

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

.fl-tt .fl-head{gap:24px;margin-bottom:20px}
.fl-tt .fl-days{gap:6px;overflow-x:auto;margin:0 -20px;padding:2px 20px}
.fl-tt .fl-day{min-height:60px;flex:1;min-width:44px}
.fl-tt .fl-filters{margin-bottom:20px}
.fl-tt .fl-row{padding:20px 12px;margin:0 -12px;grid-template-columns:112px 1fr;gap:6px 10px;align-items:start}
.fl-tt .fl-t{font-size:40px;white-space:nowrap}
.fl-tt .fl-t span{font-size:14px;margin-left:3px}
.fl-tt .fl-what{display:block}
.fl-tt .fl-name{font-family:var(--site-font-body);font-weight:600;font-size:18px;letter-spacing:0;line-height:1.55}
.fl-tt .fl-meta{display:block;font-size:14px;margin-top:2px}
.fl-tt .fl-coach{display:inline}
.fl-tt .fl-av{display:none}
.fl-tt .fl-coach+.fl-len::before{content:" · "}
.fl-tt .fl-what{padding-bottom:6px}
.fl-tt .fl-tag{display:flex;width:fit-content;margin:6px 0 -6px}
.fl-tt .fl-foot{grid-column:1/3;display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:8px}

.fl-batches .fl-bcards{grid-template-columns:minmax(0,1fr);gap:0}
.fl-batches .fl-bcard{border:0;border-top:1px solid var(--fl-dline);border-radius:0;padding:22px 0;display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:end;text-align:left}
.fl-batches .fl-bdays{grid-column:1/3}
.fl-batches .fl-bwho{display:block}
.fl-batches h3{font-size:28px;line-height:1.1}
.fl-batches .fl-bmeta{font-size:14px;margin-top:2px}
.fl-batches .fl-bplaces{margin-top:2px}
.fl-batches .fl-btime{font-size:38px;white-space:nowrap}
.fl-batches .fl-bcard>.fl-btn{grid-column:1/3;margin-top:14px}
.fl-batches .fl-one{grid-column:1/3}

.fl.fl-packsec.fl-after-plans{padding-top:40px}
.fl-plans .fl-phead{text-align:left;margin-bottom:40px}
.fl-plans .fl-phead>p{margin:14px 0 0}
.fl-plans .fl-pcards{grid-template-columns:minmax(0,1fr)}
.fl-plans .fl-pcard{padding:28px 22px}
.fl-plans .fl-badge{left:22px}
.fl-plans h3{font-size:34px}
.fl-plans .fl-price{font-size:44px}
.fl-packsec .fl-packs{padding:8px 20px;display:block}
.fl-packsec .fl-packs-head{padding:16px 0}
.fl-packsec .fl-pack{flex-direction:column;align-items:stretch;gap:10px;padding:18px 0;border-left:0;border-top:1px solid var(--fl-line)}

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

.fl-faq .fl-qgrid{display:flex;flex-direction:column;gap:28px}
.fl-faq summary{min-height:72px}
.fl-faq summary .fr{font-size:22px}
.fl-faq details p{font-size:16px}

.fl.fl-close{height:620px}
.fl-close .fl-close-body{left:20px;right:20px;bottom:48px}
.fl-close h2{font-size:58px}
.fl-close p{font-size:17px}
}
@media (min-width: 1024px) and (max-width: 1279.98px){
.fl-hero :is(h1,h2){font-size:10.5vw}
.fl-numbers li p:first-child{font-size:7.6vw}
.fl-tt .fl-day{min-width:72px}
.fl-tt .fl-row{grid-template-columns:150px minmax(0,1fr) 150px 150px}
.fl-packsec .fl-packs{grid-template-columns:200px repeat(var(--n,3),minmax(0,1fr))}
.fl-packsec .fl-pack,.fl-packsec .fl-packs-head{padding:20px 16px}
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
