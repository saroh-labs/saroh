/**
 * The discipline strip's motion (DEC-317; owner, 23 Dec 2026: "this
 * should scroll automatically"): the one loop a gym look runs. The names
 * are laid out twice (`Strip`, `ironworks/hero.tsx`), the second run a
 * copy hidden from a screen reader, and both slide left by one run's
 * width, so the row never ends. It stops under the pointer and while a
 * name in it holds the keyboard's focus, and never starts for a visitor
 * who asked for less motion. `scripts/check-site-motion.mjs` allows this
 * loop here and nowhere else.
 */
export const stripRun = (p: string): string => `
.${p}.${p}-strip .${p}-strip-run{flex:none;display:flex;align-items:center;min-width:100%}
.${p}-strip-run a{color:inherit;text-decoration:none}
.${p}-strip-run a:focus-visible{outline:2px solid currentColor;outline-offset:4px}`;

/** The slide itself: inside the sheet's no-preference block, only there. */
export const stripSlide = (p: string): string => `
/* Led by the strip, a section: Ring scopes a rule that starts at a part to the section's own classes. */
.${p}-strip .${p}-strip-run{animation:40s linear infinite ${p}-strip-slide}
.${p}-strip:hover .${p}-strip-run,.${p}-strip:focus-within .${p}-strip-run{animation-play-state:paused}
@keyframes ${p}-strip-slide{to{transform:translateX(-100%)}}`;
