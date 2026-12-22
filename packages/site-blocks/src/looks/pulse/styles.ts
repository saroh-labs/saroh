/**
 * Pulse's own sheet (DEC-317, owner 22 Dec 2026: "match the designs with
 * the built ones"): the board's CSS (`FD-VT-Pulse-Desk/Phone.dc.html`)
 * ported rule for rule, scoped to the look's sections (`.pz`).
 *
 * COLOURS ARE THE BUSINESS'S, NEVER FIXED. The board's ink, white and pink
 * are the palette's page ground, text and accent; its violet is the
 * closing band's ground and its deepest ink the footer's, all taken once
 * at the root (`pulseRoot`). The board's in-between shades (a duotone's
 * second pair, the map's ground, a full class's time) are mixed from
 * those, so a recoloured site keeps the board's steps. A section names its
 * own ground, as the board does: white, ink, the deep ink, violet or pink.
 *
 * The desk board is 1440 wide and the phone board 390: below 1024px the
 * phone's sizes and stacking apply. Motion follows the board's, only under
 * `prefers-reduced-motion: no-preference`, and never hides content: an
 * entrance moves or scales (no fade, nothing waits for a scroll), and the
 * board's ticker is a still row.
 */

/** Written at the root, where `--site-*` are the palette's own. */
export function pulseRoot(at: string): string {
    return `
            ${at} {
                --pz-ink: hsl(var(--site-bg));
                --pz-white: hsl(var(--site-fg));
                --pz-pink: hsl(var(--site-accent));
                --pz-pink-fg: hsl(var(--site-accent-fg));
                --pz-pink-text: hsl(var(--site-accent-text, var(--site-accent)));
                --pz-body: hsl(var(--site-body));
                --pz-muted: hsl(var(--site-muted));
                --pz-line: hsl(var(--site-border));
                --pz-surface: hsl(var(--site-surface));
                --pz-violet: hsl(var(--site-cta-bg));
                --pz-violet-fg: hsl(var(--site-cta-fg));
                --pz-deep: hsl(var(--site-footer-bg));
                --pz-deep-fg: hsl(var(--site-footer-fg));
            }`;
}

const PHONE = "@media (max-width: 1023.98px)";

/**
 * The house header and footer (menu sheet, account, bag kept) in the
 * board's dress: the header over the photo under a wash from the top, the
 * name in the display face after a round accent mark, the main button the
 * pink pill; the footer on the deep ink, its name set large and its
 * column heads in the accent.
 */
export function pulseChrome(at: string): string {
    const h = `${at} [data-site-header]`;
    const f = `${at} [data-site-footer]`;
    const name = `${h} a[aria-label$=", home"]`;
    return `
            ${h}[data-site-header-layout="overPhoto"] {
                background: transparent;
                background-image: linear-gradient(180deg, color-mix(in srgb, var(--pz-ink) 85%, transparent), transparent);
                border-bottom: 0;
            }
            ${h}[data-site-header-layout="overPhoto"] > div {
                --site-fg: var(--site-hero-fg);
                --site-body: var(--site-hero-fg);
                --site-border: var(--site-hero-fg);
                --site-rule: var(--site-hero-fg);
                --site-surface: var(--site-hero-bg);
                max-width: none;
            }
            ${h} > div {
                min-height: 68px;
                padding: 0 12px 0 20px;
            }
            ${name} {
                gap: 8px;
                font-size: 19px;
                font-weight: 800;
                line-height: 0.88;
                letter-spacing: -0.04em;
                text-transform: uppercase;
            }
            ${name}::before {
                content: "";
                width: 10px;
                height: 10px;
                flex: none;
                border-radius: 50%;
                background: var(--pz-pink);
            }
            ${h} nav a {
                font-weight: 600 !important;
                font-size: 15px;
                letter-spacing: 0;
                text-transform: none;
            }
            ${h} [data-site-header-action] {
                height: auto;
                min-height: 44px;
                padding: 0 18px;
                border: 0;
                border-radius: 999px;
                background: var(--pz-pink);
                color: var(--pz-pink-fg);
                font: 700 13px/1 var(--site-font-body);
                letter-spacing: 0.06em;
                text-transform: uppercase;
            }
            ${h} [data-site-menu-button] {
                background: transparent;
                color: hsl(var(--site-fg));
                border-radius: 50%;
            }
            ${h} [data-site-header-action]:hover {
                background: var(--pz-white);
                color: var(--pz-ink);
            }
            @media (min-width: 1024px) {
                ${h} > div {
                    min-height: 92px;
                    padding: 0 64px;
                }
                ${name} {
                    gap: 10px;
                    font-size: 30px;
                }
                ${name}::before {
                    width: 14px;
                    height: 14px;
                }
                ${h} nav {
                    gap: 34px;
                }
            }
            ${f} [data-site-footer-name] {
                font-size: 46px;
                font-weight: 800;
                line-height: 0.88;
                letter-spacing: -0.035em;
                text-transform: uppercase;
            }
            ${f} h2 {
                color: var(--pz-pink-text);
            }
            @media (min-width: 1024px) {
                ${f} [data-site-footer-name] {
                    font-size: 64px;
                }
            }`;
}

const INK = (pct: number) =>
    `color-mix(in srgb,var(--pz-ink) ${pct}%,transparent)`;

const RULES = `
.pz{
  --fgc:var(--pz-white);
  --soft:color-mix(in srgb,var(--pz-body) 50%,var(--pz-white));
  --lilac:color-mix(in srgb,var(--pz-violet) 62%,var(--pz-white));
  --dusk:color-mix(in srgb,var(--pz-violet) 30%,var(--pz-ink));
  --plum:color-mix(in srgb,var(--pz-line) 50%,var(--pz-surface));
  --dim:color-mix(in srgb,var(--pz-muted) 68%,var(--pz-ink));
  --rowhov:color-mix(in srgb,var(--pz-surface) 45%,var(--pz-ink));
  position:relative;box-sizing:border-box;background:var(--pz-ink);color:var(--fgc);
  font:400 17px/1.5 var(--site-font-body);text-align:left;
}
.pz *,.pz *::before,.pz *::after{box-sizing:border-box}
.pz :is(h1,h2,h3,p,ul,blockquote,figure){margin:0}
.pz ul{padding:0;list-style:none}
.pz :is(h1,h2,h3){color:inherit}
.pz a{color:inherit;text-decoration:none}
.pz .pz-in{max-width:1312px;margin-left:auto;margin-right:auto}
.pz .d{font-family:var(--site-font-heading);font-weight:800;text-transform:uppercase;letter-spacing:-.035em;line-height:.88}
.pz :is(h1,h2).d{white-space:pre-line}
.pz .lb{font:700 12px/1.2 var(--site-font-body);letter-spacing:.14em;text-transform:uppercase}
.pz .pz-pk{color:var(--pz-pink-text)}
.pz .pz-num{font-variant-numeric:tabular-nums}
.pz em[data-site-em]{font-style:normal;color:transparent;-webkit-text-stroke:2px var(--fgc)}
.pz .pz-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:0 26px;font:700 15px/1 var(--site-font-body);letter-spacing:.06em;text-transform:uppercase;text-decoration:none;border:0;border-radius:999px;white-space:nowrap;cursor:pointer}
.pz .pz-btn svg{flex:none}
.pz .pz-btn:disabled,.pz .pz-btn[aria-disabled=true]{background:transparent;color:var(--dim);box-shadow:inset 0 0 0 2px var(--dim);cursor:not-allowed}
.pz .pz-bp{background:var(--pz-pink);color:var(--pz-pink-fg)}
.pz .pz-bp:hover{background:var(--pz-white);color:var(--pz-ink)}
.pz .pz-bi{background:var(--pz-ink);color:var(--pz-white)}
.pz .pz-bi:hover{background:var(--pz-violet);color:var(--pz-violet-fg)}
.pz .pz-bo{background:transparent;border:2px solid currentColor;color:var(--fgc)}
.pz .pz-bo:hover{background:var(--pz-white);color:var(--pz-ink);border-color:var(--pz-white)}
.pz .pz-bo.pz-pk{color:var(--pz-pink-text)}
.pz .pz-sm{min-height:44px;padding:0 18px;font-size:13px}
.pz .pz-pick{background:var(--pz-surface);color:var(--pz-white);border:0;cursor:pointer}
.pz .pz-pick:is([aria-pressed=true],[aria-selected=true]){background:var(--pz-pink);color:var(--pz-pink-fg)}
.pz :is(a,button,input,summary):focus-visible{outline:none;box-shadow:0 0 0 3px var(--pz-ink),0 0 0 6px var(--pz-pink);border-radius:999px}
.pz :is(.pz-tile,.pz-ph,.pz-map):focus-visible{border-radius:24px}
.pz .pz-ul{background:linear-gradient(currentColor,currentColor) left bottom/0 2px no-repeat;padding-bottom:2px}
.pz .pz-ul:hover{background-size:100% 2px}
.pz .pz-tag{display:inline-flex;align-items:center;gap:6px;font:700 12px/1 var(--site-font-body);letter-spacing:.08em;text-transform:uppercase;padding:7px 11px;border-radius:999px;white-space:nowrap}
.pz .pz-duo{display:block;position:relative;overflow:hidden;background:var(--pz-pink);isolation:isolate}
.pz .pz-duo img{display:block;width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.18) brightness(1.06);mix-blend-mode:multiply}
.pz .pz-duo::after{content:"";position:absolute;inset:0;background:var(--dusk);mix-blend-mode:lighten;pointer-events:none}
.pz .pz-duo.pz-v{background:var(--lilac)}
.pz .pz-duo.pz-v::after{background:var(--pz-ink)}
.pz :is(.pz-tile,.pz-ph):hover .pz-duo{background:var(--lilac)}
.pz :is(.pz-tile,.pz-ph):hover .pz-duo::after{background:var(--pz-ink)}
.pz :is(.pz-tile,.pz-ph):hover .pz-duo.pz-v{background:var(--pz-pink)}
.pz :is(.pz-tile,.pz-ph):hover .pz-duo.pz-v::after{background:var(--dusk)}
.pz .pz-fill{position:absolute;inset:0}
.pz .pz-scrim{position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,transparent 35%,${INK(88)} 100%)}
.pz .pz-lift:hover{box-shadow:0 0 0 3px var(--pz-pink),0 24px 48px rgb(0 0 0/.35)}
.pz .pz-ph{display:block;position:relative;overflow:hidden;cursor:pointer;border:0;padding:0;background:none;color:inherit;font:inherit;text-align:left}
.pz .pz-note{padding:32px 0;font-size:17px;color:var(--pz-body)}
.pz .pz-sk{background:var(--pz-surface)}
.pz .pz-face{width:32px;height:32px;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;background:var(--lilac);color:var(--pz-ink);font:800 14px/1 var(--site-font-heading);text-transform:uppercase}

/* Section heads: the label and big heading left, its line right. */
.pz .pz-head{display:flex;justify-content:space-between;align-items:flex-end;gap:32px}
.pz .pz-h2{font-size:96px}
.pz .lb+.pz-h2{margin-top:18px}
.pz .pz-head>p{max-width:420px;font-size:18px;color:var(--pz-body)}

/* 2 Hero */
.pz.pz-hero{height:860px;overflow:hidden}
.pz-hero .pz-wash{position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,${INK(92)} 0%,${INK(55)} 48%,transparent 75%)}
.pz-hero .pz-next{position:absolute;right:max(64px,calc(50% - 656px));top:150px;z-index:2;width:300px;background:var(--pz-pink);color:var(--pz-pink-fg);padding:20px 22px;border-radius:22px;display:flex;gap:14px;align-items:center}
.pz-hero .pz-next svg{flex:none}
.pz-hero .pz-next .lb{display:block;letter-spacing:.1em}
.pz-hero .pz-next-name{display:block;font:800 21px/1.15 var(--site-font-heading);margin-top:4px}
.pz-hero .pz-next-line{display:block;font:600 14px/1.3 var(--site-font-body);margin-top:2px}
.pz-hero .pz-next-phone{display:none}
.pz-hero .pz-hero-body{position:absolute;left:max(64px,calc(50% - 656px));bottom:84px;z-index:2;max-width:900px}
.pz-hero :is(h1,h2).d{font-size:176px;overflow:hidden}
.pz-hero .lb+.d{margin-top:22px}
.pz-hero .pz-hero-line{font-size:21px;line-height:1.45;max-width:560px;margin-top:28px;color:var(--soft)}
.pz-hero .pz-hero-go{display:flex;gap:16px;margin-top:34px}
.pz-hero .pz-hero-go .pz-btn{min-height:60px;padding:0 32px;font-size:16px}
.pz-hero .pz-hero-go .pz-bo{padding:0 30px}
.pz.pz-strip{display:flex;overflow:hidden;white-space:nowrap;background:var(--pz-pink);color:var(--pz-pink-fg);padding:18px 0}
.pz-strip>div{display:flex;flex:none}
.pz-strip .d{font-size:44px;padding-right:28px}
.pz-strip .d>span{padding-left:24px}

/* 3 First class */
.pz.pz-first{--fgc:var(--pz-ink);background:var(--pz-white);padding:110px 64px}
.pz-first .pz-first-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:24px;align-items:center}
.pz-first .pz-first-grid>div:first-child{grid-column:1/span 7}
.pz-first .lb{color:var(--pz-violet)}
.pz-first h2{font-size:128px;margin-top:20px}
.pz-first .pz-first-card{grid-column:8/span 5;background:var(--pz-violet);color:var(--pz-violet-fg);border-radius:28px;padding:40px}
.pz-first .pz-first-lead{font:800 30px/1.1 var(--site-font-heading)}
.pz-first ul{margin-top:24px;display:flex;flex-direction:column;gap:14px;font-size:17px}
.pz-first li{display:flex;gap:12px}
.pz-first li svg{flex:none;color:var(--pz-pink)}
.pz-first .pz-btn{margin-top:30px;width:100%;min-height:60px}

/* 4 Classes */
.pz.pz-classes{padding:120px 64px}
.pz-classes .pz-tiles{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-rows:330px;gap:20px;margin-top:56px}
.pz-classes .pz-tile{position:relative;display:block;overflow:hidden;border-radius:24px;grid-column:span 4}
.pz-classes [data-n="1"] .pz-tile{grid-column:span 12}
.pz-classes [data-n="2"] .pz-tile{grid-column:span 6}
.pz-classes [data-n="4"] .pz-tile{grid-column:span 3}
.pz-classes .pz-bento .pz-tile:nth-child(1){grid-column:1/span 5;grid-row:1/span 2}
.pz-classes .pz-bento .pz-tile:nth-child(2){grid-column:6/span 4}
.pz-classes .pz-bento .pz-tile:nth-child(3){grid-column:10/span 3}
.pz-classes .pz-bento .pz-tile:nth-child(4){grid-column:6/span 3}
.pz-classes .pz-bento .pz-tile:nth-child(5){grid-column:9/span 4}
.pz-classes .pz-tile-words{position:absolute;left:28px;right:28px;bottom:26px;z-index:2}
.pz-classes .pz-tile h3{font-size:54px;overflow-wrap:anywhere}
.pz-classes .pz-bento .pz-tile:nth-child(1) h3{font-size:92px}
.pz-classes .pz-bento .pz-tile:nth-child(5) h3{font-size:44px}
.pz-classes .pz-tile p{font-size:16px;margin-top:10px;color:var(--soft)}
.pz-classes .pz-cue{display:none}
@media (hover:hover){
.pz-classes .pz-cue{display:inline-flex;align-items:center;gap:8px;margin-top:12px;background:var(--pz-pink);color:var(--pz-pink-fg);font:700 13px/1 var(--site-font-body);letter-spacing:.08em;text-transform:uppercase;padding:10px 14px;border-radius:999px}
.pz-classes .pz-tile:not(:hover,:focus-visible) .pz-cue{background:transparent;color:transparent}
}

/* 5 Timetable */
.pz.pz-tt{background:var(--pz-deep);padding:120px 64px}
.pz-tt .pz-filters{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;max-width:60%}
.pz-tt .pz-filters[data-many]{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;scrollbar-width:thin;padding:4px 4px 8px;margin-bottom:-8px}
.pz-tt .pz-filters[data-many] .pz-btn{flex:none}
.pz-tt .pz-days{display:flex;gap:12px;margin-top:48px}
.pz-tt .pz-day{flex:1;min-height:76px;border-radius:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-family:inherit}
.pz-tt .pz-day .lb{letter-spacing:.1em}
.pz-tt .pz-day .d{font-size:30px}
.pz-tt .pz-rows{margin-top:28px;border-bottom:1px solid var(--pz-line);min-height:calc(var(--pz-rows,0)*160px)}
.pz-tt .pz-row{border-top:1px solid var(--pz-line);display:grid;grid-template-columns:230px 1fr 380px;align-items:center;gap:24px;padding:26px 16px;margin:0 -16px}
.pz-tt .pz-row-sk{height:160px}
.pz-tt .pz-row:hover{background:var(--rowhov);box-shadow:inset 4px 0 0 var(--pz-pink)}
.pz-tt .pz-t{font-size:72px}
.pz-tt .pz-t span{font-size:26px;letter-spacing:0;margin-left:6px}
.pz-tt .pz-full .pz-t{color:var(--dim)}
.pz-tt .pz-what-top{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.pz-tt .pz-row h3{font:800 30px/1.1 var(--site-font-heading);letter-spacing:-.02em}
.pz-tt .pz-who{display:flex;gap:10px;align-items:center;margin-top:10px;font-size:16px;color:var(--pz-body)}
.pz-tt .pz-act{display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:flex-end}
.pz-tt .pz-places{letter-spacing:.08em}
.pz-tt .pz-tag-in{background:var(--pz-violet);color:var(--pz-violet-fg)}
.pz-tt .pz-tag-full{background:var(--plum);color:var(--pz-white)}
.pz-tt [role=alert] .pz-btn{margin-bottom:32px}
.pz-tt .pz-week{margin-top:28px}
.pz-tt .pz-week a{display:inline-flex;align-items:center;gap:8px;min-height:44px;font:700 15px/1 var(--site-font-body);letter-spacing:.06em;text-transform:uppercase}

/* 6 Batches */
.pz.pz-batches{--fgc:var(--pz-violet-fg);background:var(--pz-violet);padding:110px 64px}
.pz-batches .pz-head>p{color:inherit}
.pz-batches .pz-bcards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px;margin-top:56px}
.pz-batches .pz-bcard{--fgc:var(--pz-white);background:var(--pz-ink);color:var(--pz-white);border-radius:26px;padding:34px;display:flex;flex-direction:column;gap:18px}
.pz-batches .pz-btime{font-size:76px}
.pz-batches .pz-btime span{font-size:28px;letter-spacing:0;margin-left:6px}
.pz-batches h3{font:800 30px/1.1 var(--site-font-heading);letter-spacing:-.02em}
.pz-batches .pz-bmeta{font-size:16px;color:var(--pz-body)}
.pz-batches .pz-bgo{display:flex;gap:12px;flex-wrap:wrap;margin-top:auto;padding-top:8px}
.pz-batches .pz-bnote{margin-top:28px;font-size:16px}
.pz-batches .pz-bnote+.pz-bcards{margin-top:20px}

/* 7 Memberships, 8 class packs */
.pz.pz-plans{padding:130px 64px 120px}
.pz.pz-plans.pz-has-packs{padding-bottom:0}
.pz.pz-plans.pz-after-plans{padding-top:0}
.pz.pz-plans.pz-packsec:not(.pz-after-plans) .pz-pack:first-of-type{margin-top:0}
.pz-plans .pz-plans-head{text-align:center}
.pz-plans .pz-plans-head>p:not(.lb){font-size:18px;color:var(--pz-body);margin-top:22px}
.pz-plans .pz-seg{display:inline-flex;gap:6px;margin-top:26px;background:var(--pz-surface);border-radius:999px;padding:6px}
.pz-plans .pz-pcards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px;margin-top:80px;align-items:stretch}
.pz-plans .pz-pcards[data-n="1"]{grid-template-columns:minmax(0,440px);justify-content:center}
.pz-plans .pz-pcards[data-n="2"]{grid-template-columns:repeat(2,minmax(0,440px));justify-content:center}
.pz-plans .pz-pcard{--fgc:var(--pz-white);background:var(--pz-surface);color:var(--pz-white);position:relative;border-radius:28px;padding:40px 36px;display:flex;flex-direction:column;gap:22px}
.pz-plans .pz-hi{--fgc:var(--pz-pink-fg);background:var(--pz-pink);color:var(--pz-pink-fg);margin-top:-24px;margin-bottom:24px}
.pz-plans .pz-hi>.pz-tag{background:var(--pz-ink);color:var(--pz-white);position:absolute;top:28px;right:28px}
.pz-plans .pz-pcard h3{font-size:72px;overflow-wrap:anywhere}
.pz-plans .pz-price{font:800 34px/1 var(--site-font-heading);letter-spacing:-.02em}
.pz-plans .pz-price span{font:600 16px var(--site-font-body);letter-spacing:0}
.pz-plans .pz-gst{font-size:14px;margin-top:-14px}
.pz-plans .pz-ticks{display:flex;flex-direction:column;gap:12px;font-size:16px}
.pz-plans .pz-ticks li{display:flex;gap:10px}
.pz-plans .pz-ticks svg{flex:none;color:var(--pz-pink)}
.pz-plans .pz-hi .pz-ticks svg{color:inherit}
.pz-plans .pz-pcard>.pz-btn{margin-top:auto;width:100%}
.pz-plans .pz-pack{margin-top:44px;border:2px solid var(--pz-line);border-radius:24px;padding:26px 32px;display:flex;align-items:center;gap:32px}
.pz-plans .pz-pack+.pz-pack{margin-top:16px}
.pz-plans .pz-pack>.lb{flex:none}
.pz-plans .pz-pack h3{font:800 30px/1.1 var(--site-font-heading);letter-spacing:-.02em;flex:none}
.pz-plans .pz-pack-line{font-size:16px;color:var(--pz-body);flex:1}
.pz-plans .pz-pack-buy{display:flex;align-items:center;gap:32px;flex:none}
.pz-plans .pz-pack-price{font:800 26px/1 var(--site-font-heading)}

/* 9 Coaches */
.pz.pz-coaches{background:var(--pz-deep);padding:120px 64px}
.pz-coaches .pz-head>p{font-size:16px}
.pz-coaches .pz-cgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:22px;margin-top:56px}
.pz-coaches .pz-coach{display:flex;flex-direction:column;gap:18px;width:100%;border-radius:24px}
.pz-coaches .pz-coach .pz-duo{height:440px;border-radius:24px;width:100%}
.pz-coaches .pz-cname{font-size:46px;display:block;overflow-wrap:anywhere}
.pz-coaches .pz-cname span{display:block;color:var(--pz-pink-text)}
.pz-coaches .pz-cline{font-size:16px;color:var(--pz-body);display:block;padding-bottom:6px}
.pz-coaches .pz-swipe{display:none}

/* 10 Numbers */
.pz.pz-numbers{--fgc:var(--pz-pink-fg);background:var(--pz-pink);padding:40px 64px}
.pz-numbers ul{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.pz-numbers li{padding:44px 32px}
.pz-numbers li+li{border-left:2px solid var(--pz-pink-fg)}
.pz-numbers .d{font-size:112px;overflow-wrap:anywhere}
.pz-numbers .d+p{font:700 18px/1.3 var(--site-font-body);margin-top:16px}

/* 11 On the floor */
.pz.pz-floor{padding:120px 0 0}
.pz-floor .pz-floor-head{padding:0 64px;max-width:1440px}
.pz-floor .pz-fgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:340px;gap:8px;margin-top:56px}
.pz-floor .pz-fgrid>li:first-child{grid-column:1/span 2;grid-row:1/span 2}
.pz-floor .pz-fgrid[data-n="4"]>li:last-child,.pz-floor .pz-fgrid[data-n="3"]>li:nth-child(n+2){grid-column:span 2}
.pz-floor .pz-fgrid:is([data-n="1"],[data-n="2"])>li{grid-column:span 2;grid-row:span 2}
.pz-floor .pz-ph{width:100%;height:100%}

/* 12 Members */
.pz.pz-members{padding:130px 64px 120px}
.pz-members .pz-lead>p{font:800 64px/1.05 var(--site-font-heading);letter-spacing:-.03em;margin-top:26px;max-width:1180px}
.pz-members .pz-lead footer{margin-top:30px}
.pz-members footer span{color:var(--pz-body);font-weight:600;letter-spacing:.08em}
.pz-members .pz-mgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:40px;margin-top:80px}
.pz-members .pz-mgrid blockquote{border-top:2px solid var(--pz-pink);padding:24px 20px 20px;margin:0 -20px;border-radius:0 0 18px 18px}
.pz-members .pz-mgrid p{font:700 22px/1.4 var(--site-font-body)}
.pz-members .pz-mgrid footer{margin-top:18px}

/* 13 Visit */
.pz.pz-visit{--fgc:var(--pz-violet-fg);background:var(--pz-violet);padding:110px 64px}
.pz-visit .pz-vgrid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-template-rows:auto 1fr;column-gap:24px}
.pz-visit .pz-vhead,.pz-visit .pz-vside{grid-column:1/span 5}
.pz-visit .pz-addr{display:flex;gap:12px;font-size:19px;margin-top:34px}
.pz-visit .pz-addr svg{flex:none}
.pz-visit .pz-hours{margin-top:30px;display:flex;flex-direction:column;gap:4px;background:var(--pz-ink);color:var(--pz-white);border-radius:22px;padding:14px}
.pz-visit .pz-hours li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:16px 18px;border-radius:14px;border-bottom:1px solid var(--pz-line)}
.pz-visit .pz-hours li>span:first-child{font-weight:700}
.pz-visit .pz-hours li>span:last-child{font-weight:600;white-space:nowrap}
.pz-visit .pz-hours li[aria-current]{background:var(--pz-pink);color:var(--pz-pink-fg);border-bottom:0}
.pz-visit .pz-vgo{display:flex;gap:14px;margin-top:30px;flex-wrap:wrap}
.pz-visit .pz-map{grid-column:7/span 6;grid-row:1/span 2;border-radius:28px;min-height:560px;background:color-mix(in srgb,var(--pz-surface) 75%,var(--pz-ink));color:var(--pz-white)}
.pz-visit .pz-map>svg{position:absolute;inset:0}
.pz-visit .pz-roads{stroke:var(--pz-line)}
.pz-visit .pz-route{stroke:var(--pz-pink)}
.pz-visit .pz-pin{position:absolute;left:50%;top:46%;translate:-50% -100%;display:flex;flex-direction:column;align-items:center}
.pz-visit .pz-pin span{background:var(--pz-pink);color:var(--pz-pink-fg);border-radius:999px;padding:12px 18px;font:800 16px/1 var(--site-font-heading);text-transform:uppercase;white-space:nowrap}
.pz-visit .pz-pin i{width:4px;height:26px;background:var(--pz-pink)}
.pz-visit .pz-map .pz-btn{position:absolute;left:24px;bottom:24px}

/* 14 Questions */
.pz.pz-faq{padding:120px 64px}
.pz-faq .pz-fgrid2{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:24px}
.pz-faq .pz-fgrid2>div:first-child{grid-column:1/span 4}
.pz-faq .pz-fgrid2>div:last-child{grid-column:5/span 8}
.pz-faq .pz-flist{border-bottom:2px solid var(--pz-line);min-height:420px}
.pz-faq details{border-top:2px solid var(--pz-line);padding:28px 0}
.pz-faq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:24px;min-height:44px;border-radius:12px;font:800 32px/1.15 var(--site-font-heading);letter-spacing:-.02em}
.pz-faq summary::-webkit-details-marker{display:none}
.pz-faq .pz-fq-ic{width:48px;height:48px;border-radius:50%;flex:none;display:grid;place-items:center;border:2px solid var(--pz-white)}
.pz-faq details[open] .pz-fq-ic{rotate:45deg;background:var(--pz-pink);color:var(--pz-pink-fg);border-color:var(--pz-pink)}
.pz-faq details p{font-size:18px;color:var(--pz-body);margin-top:16px;max-width:820px}
.pz-faq .pz-ask{margin-top:24px;font-size:17px;color:var(--pz-body)}
.pz-faq .pz-ask a{color:var(--pz-white);font-weight:700;display:inline-flex;align-items:center;min-height:44px}

/* 15 Closing */
.pz.pz-close{height:720px;overflow:hidden}
.pz-close .pz-wash{position:absolute;inset:0;z-index:1;background:linear-gradient(0deg,${INK(70)},${INK(10)})}
.pz-close .pz-close-card{--fgc:var(--pz-pink-fg);position:absolute;right:max(64px,calc(50% - 656px));bottom:72px;z-index:2;background:var(--pz-pink);color:var(--pz-pink-fg);border-radius:32px;padding:56px 56px 52px;max-width:860px}
.pz-close h2{font-size:120px}
.pz-close p{font-size:20px;font-weight:600;margin-top:24px}
.pz-close .pz-btn{margin-top:30px;min-height:60px;padding:0 32px}

@media (prefers-reduced-motion: no-preference){
.pz .pz-btn{transition:background-color .18s,color .18s,border-color .18s,transform .12s}
.pz .pz-btn:active{transform:scale(.98)}
.pz .pz-ul{transition:background-size .25s ease-out}
.pz .pz-lift{transition:transform .2s ease-out,box-shadow .2s ease-out}
.pz .pz-lift:hover{transform:translateY(-6px)}
.pz .pz-duo img{transition:transform .9s ease-out}
.pz :is(.pz-tile,.pz-ph):hover .pz-duo img{transform:scale(1.04)}
.pz .pz-row{transition:background-color .15s,box-shadow .15s}
.pz .pz-fq-ic{transition:rotate .25s ease-out,background-color .2s}
.pz-hero .pz-rise{animation:pz-rise .6s cubic-bezier(.2,.7,.2,1) both}
.pz-hero .pz-in-up{animation:pz-up .5s ease-out .2s both}
.pz-hero .pz-kb img{animation:pz-kb 12s ease-out both}
@keyframes pz-rise{from{transform:translateY(40px)}}
@keyframes pz-up{from{transform:translateY(12px)}}
@keyframes pz-kb{from{transform:scale(1.12)}}
}

${PHONE}{
.pz .pz-head{display:block}
.pz .pz-h2{font-size:58px}
.pz .lb+.pz-h2{margin-top:14px}
.pz .pz-head>p{max-width:none;font-size:16px;margin-top:16px}

.pz.pz-hero{height:740px}
.pz-hero .pz-wash{background:linear-gradient(180deg,${INK(20)} 0%,${INK(35)} 35%,${INK(95)} 78%)}
.pz-hero .pz-next,.pz-hero .pz-hero-eyebrow{display:none}
.pz-hero .pz-next-phone{display:inline-flex;background:var(--pz-pink);color:var(--pz-pink-fg);min-height:44px;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.pz-hero .pz-hero-body{left:20px;right:20px;bottom:36px;max-width:none}
.pz-hero :is(h1,h2).d{font-size:78px;margin-top:20px}
.pz-hero .pz-hero-line{font-size:17px;line-height:1.5;margin-top:18px}
.pz-hero .pz-hero-go{flex-direction:column;gap:12px;margin-top:24px}
.pz-hero .pz-hero-go .pz-btn{width:100%;min-height:56px;padding:0 26px;font-size:15px}
.pz-hero .pz-hero-go .pz-bo{min-height:52px}
.pz.pz-strip{padding:16px 0}
.pz-strip .d{font-size:32px}

.pz.pz-first{padding:72px 20px 64px}
.pz-first .pz-first-grid{display:block}
.pz-first h2{font-size:68px;margin-top:16px}
.pz-first em[data-site-em]{-webkit-text-stroke-width:1.6px}
.pz-first .pz-first-card{border-radius:24px;padding:26px 22px;margin-top:32px}
.pz-first .pz-first-lead{font:800 24px/1.15 var(--site-font-heading)}
.pz-first ul{margin-top:18px;gap:12px;font-size:16px}
.pz-first li{gap:10px}
.pz-first .pz-btn{margin-top:22px;min-height:56px}
.pz-first .pz-btn svg{display:none}

.pz.pz-classes{padding:76px 20px 72px}
.pz-classes .pz-tiles{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:auto;gap:10px;margin-top:28px}
.pz-classes .pz-tiles .pz-tile:nth-child(n){grid-column:auto;grid-row:auto;height:220px;border-radius:20px}
.pz-classes .pz-tiles .pz-tile:first-child,.pz-classes .pz-bento .pz-tile:nth-child(5){grid-column:1/span 2;height:240px}
.pz-classes .pz-tile-words{left:16px;right:12px;bottom:14px}
.pz-classes .pz-tiles .pz-tile:nth-child(n) h3{font-size:30px}
.pz-classes .pz-tiles .pz-tile:first-child h3{font-size:44px}
.pz-classes .pz-bento .pz-tile:nth-child(5) h3{font-size:36px}
.pz-classes .pz-tile p{display:none;font-size:14px;margin-top:6px}
.pz-classes .pz-tile:first-child p,.pz-classes .pz-bento .pz-tile:nth-child(5) p{display:block}
.pz-classes .pz-cue{display:none}

.pz.pz-tt{padding:76px 20px 64px}
.pz-tt .pz-in{display:flex;flex-direction:column}
.pz-tt .pz-in>*{order:4}
.pz-tt .pz-head{display:contents}
.pz-tt .pz-head>div:first-child{order:1}
.pz-tt .pz-days{order:2;gap:8px;margin:26px -20px 0 -4px;padding:4px 20px 6px 4px;overflow-x:auto;scrollbar-width:none}
.pz-tt .pz-filters{order:3;gap:8px;margin:14px -20px 0 -4px;padding:4px 20px 6px 4px;justify-content:flex-start;max-width:none;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
.pz-tt .pz-filters .pz-btn{flex:none}
.pz-tt .pz-day{flex:none;width:60px;min-height:68px;border-radius:16px}
.pz-tt .pz-day .lb{font-size:11px;letter-spacing:.08em}
.pz-tt .pz-day .d{font-size:24px}
.pz-tt .pz-rows{margin-top:20px;min-height:calc(var(--pz-rows,0)*250px)}
.pz-tt .pz-row{display:flex;flex-direction:column;align-items:stretch;gap:0;padding:22px 12px;margin:0 -12px}
.pz-tt .pz-row-sk{height:250px}
.pz-tt .pz-t{font-size:56px}
.pz-tt .pz-t span{font-size:20px;margin-left:5px}
.pz-tt .pz-what,.pz-tt .pz-what-top{display:contents}
.pz-tt .pz-row h3{font:800 23px/1.15 var(--site-font-heading);letter-spacing:-.01em;margin-top:10px}
.pz-tt .pz-who{gap:8px;margin-top:8px;font-size:15px}
.pz-tt .pz-face{width:26px;height:26px;font-size:12px}
.pz-tt .pz-tag-in{order:3;align-self:flex-start;margin-top:10px}
.pz-tt .pz-act{order:4;justify-content:space-between;gap:10px;margin-top:16px}
.pz-tt .pz-act .pz-bp{padding:0 26px;margin-left:auto}
.pz-tt .pz-places{letter-spacing:.06em}

.pz.pz-batches{padding:72px 20px 64px}
.pz-batches .pz-bcards{display:flex;flex-direction:column;gap:14px;margin-top:28px}
.pz-batches .pz-bcard{border-radius:22px;padding:24px 22px;gap:12px}
.pz-batches .pz-btime{font-size:56px}
.pz-batches .pz-btime span{font-size:22px;margin-left:5px}
.pz-batches h3{font:800 24px/1.1 var(--site-font-heading);letter-spacing:normal}
.pz-batches .pz-bmeta{font-size:15px}
.pz-batches .pz-bgo{flex-direction:column;margin-top:6px;padding-top:0}
.pz-batches .pz-bgo .pz-btn{width:100%}
.pz-batches .pz-bgo .pz-bp{min-height:50px}

.pz.pz-plans{padding:76px 20px 64px}
.pz-plans .pz-plans-head{text-align:left}
.pz-plans .pz-plans-head>p:not(.lb){font-size:16px;margin-top:16px}
.pz-plans .pz-seg{display:flex;margin-top:20px}
.pz-plans .pz-seg .pz-btn{flex:1}
.pz-plans .pz-pcards:nth-child(n){display:flex;flex-direction:column;gap:14px;margin-top:24px}
.pz-plans .pz-pcard{border-radius:24px;padding:28px 22px;gap:16px}
.pz-plans .pz-hi{order:-1;margin-top:0;margin-bottom:0}
.pz-plans .pz-hi>.pz-tag{top:24px;right:20px}
.pz-plans .pz-pcard h3{font-size:54px}
.pz-plans .pz-price{font:800 28px/1 var(--site-font-heading);letter-spacing:normal}
.pz-plans .pz-price span{font:600 15px var(--site-font-body)}
.pz-plans .pz-gst{margin-top:-8px}
.pz-plans .pz-ticks{gap:10px;font-size:15px}
.pz-plans .pz-pcard>.pz-btn{margin-top:4px}
.pz-plans .pz-pack{display:block;margin-top:20px;border-radius:22px;padding:22px 20px}
.pz-plans .pz-pack h3{font:800 26px/1.1 var(--site-font-heading);letter-spacing:normal;margin-top:12px}
.pz-plans .pz-pack-line{font-size:15px;margin-top:8px}
.pz-plans .pz-pack-buy{justify-content:space-between;margin-top:18px}
.pz-plans .pz-pack-price{font:800 24px/1 var(--site-font-heading)}

.pz.pz-coaches{padding:76px 0 64px}
.pz-coaches .pz-head{padding:0 20px}
.pz-coaches .pz-head>p{display:none}
.pz-coaches .pz-cgrid{display:flex;gap:14px;margin-top:28px;padding:4px 20px 6px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
.pz-coaches .pz-cgrid>li{flex:none;width:262px;scroll-snap-align:start}
.pz-coaches .pz-coach{gap:14px;border-radius:22px}
.pz-coaches .pz-coach .pz-duo{height:330px;border-radius:22px}
.pz-coaches .pz-cname{font-size:36px}
.pz-coaches .pz-cname span{display:inline}
.pz-coaches .pz-cline{font-size:15px;padding-bottom:4px}
.pz-coaches .pz-swipe{display:block;padding:0 20px;margin-top:22px;color:var(--pz-muted)}

.pz.pz-numbers{padding:16px 4px}
.pz-numbers ul{grid-template-columns:repeat(2,minmax(0,1fr))}
.pz-numbers li{padding:24px 16px}
.pz-numbers li:nth-child(odd){border-left:0}
.pz-numbers li:nth-child(n+3){border-top:2px solid var(--pz-pink-fg)}
.pz-numbers .d{font-size:60px}
.pz-numbers .d+p{font:700 15px/1.3 var(--site-font-body);margin-top:10px}

.pz.pz-floor{padding-top:76px}
.pz-floor .pz-floor-head{padding:0 20px}
.pz-floor .pz-fgrid{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:auto;gap:6px;margin-top:28px}
.pz-floor .pz-fgrid>li{height:190px}
.pz-floor .pz-fgrid:nth-child(n)>li:nth-child(n){grid-row:auto}
.pz-floor .pz-fgrid>li:first-child{height:250px}
.pz-floor .pz-fgrid[data-n="2"]>li{height:250px}

.pz.pz-members{padding:76px 20px 64px}
.pz-members .pz-lead>p{font:800 34px/1.12 var(--site-font-heading);letter-spacing:-.02em;margin-top:18px}
.pz-members .pz-lead footer{margin-top:20px}
.pz-members footer span{letter-spacing:.06em}
.pz-members .pz-mgrid{display:flex;flex-direction:column;gap:28px;margin-top:44px}
.pz-members .pz-mgrid blockquote{padding:18px 0 0;margin:0;border-radius:0}
.pz-members .pz-mgrid p{font:700 18px/1.45 var(--site-font-body)}
.pz-members .pz-mgrid footer{margin-top:14px}

.pz.pz-visit{padding:72px 20px 64px}
.pz-visit .pz-vgrid{display:flex;flex-direction:column}
.pz-visit .pz-map{order:1;min-height:0;height:250px;border-radius:22px;margin-top:26px}
.pz-visit .pz-vside{order:2}
.pz-visit .pz-addr{gap:10px;font-size:16px;margin-top:22px}
.pz-visit .pz-hours{margin-top:20px;gap:2px;border-radius:18px;padding:10px}
.pz-visit .pz-hours li{padding:14px;border-radius:12px;font-size:15px}
.pz-visit .pz-vgo{flex-direction:column;gap:10px;margin-top:20px}
.pz-visit .pz-vgo .pz-btn{width:100%}
.pz-visit .pz-pin{top:52%}
.pz-visit .pz-pin span{padding:9px 14px;font-size:14px}
.pz-visit .pz-pin i{width:3px;height:18px}
.pz-visit .pz-map .pz-btn{left:14px;bottom:14px}
.pz-visit .pz-map .pz-btn svg{display:none}

.pz.pz-faq{padding:76px 20px 64px}
.pz-faq .pz-fgrid2{display:block}
.pz-faq .pz-flist{margin-top:26px}
.pz-faq details{padding:20px 0}
.pz-faq summary{gap:16px;font:800 21px/1.2 var(--site-font-heading);letter-spacing:normal}
.pz-faq .pz-fq-ic{width:44px;height:44px}
.pz-faq details p{font-size:16px;margin-top:12px}

.pz.pz-close{height:600px}
.pz-close .pz-wash{display:none}
.pz-close .pz-close-card{left:14px;right:14px;bottom:20px;border-radius:26px;padding:30px 22px 24px;max-width:none}
.pz-close h2{font-size:58px}
.pz-close p{font-size:16px;margin-top:14px}
.pz-close .pz-btn{margin-top:20px;width:100%;min-height:56px}
.pz-close .pz-btn svg{display:none}
}
@media (min-width: 1024px) and (max-width: 1279.98px){
.pz-hero :is(h1,h2).d{font-size:132px}
.pz-first h2{font-size:96px}
.pz-close h2{font-size:92px}
.pz-numbers .d{font-size:84px}
.pz-plans .pz-pcard h3{font-size:54px}
.pz-coaches .pz-cname{font-size:36px}
.pz-coaches .pz-coach .pz-duo{height:340px}
.pz-classes .pz-bento .pz-tile:nth-child(1) h3{font-size:68px}
.pz-classes .pz-tile h3{font-size:40px}
.pz-tt .pz-row{grid-template-columns:190px minmax(0,1fr) 300px}
.pz-tt .pz-t{font-size:60px}
.pz-plans .pz-pack{flex-wrap:wrap}
}
`;

/**
 * The sheet, every selector led by \`.pz.pz\` (a section's own class, twice):
 * it outranks the look's dress rules for the house blocks
 * (\`:root [data-site-section] h2\`), which it replaces here.
 */
export const PULSE_CSS = RULES.replace(/\.pz(?![-\w])/g, ".pz.pz").replace(
    // A selector's start: not a class inside `:is(…)`.
    /(^|[\n}]|,(?![^()]*\)))(\s*)\.pz-/g,
    "$1$2.pz.pz.pz-",
);
