/*
 * Class strings every look's chrome shares. A plain module, not a client
 * one: a server component reading a constant from a "use client" module
 * gets a client reference, which printed "LOOK_RING() from the server"
 * into the header's class attribute.
 */

/** A ring every look's chrome shares: the page's ink, 2px, set off. */
export const LOOK_RING =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-fg focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg";

/** Colour changes over the look's base step (140ms), never longer. */
export const LOOK_EASE =
    "transition-[color,background-color,border-color,box-shadow,opacity] duration-[var(--site-motion-base,140ms)] [transition-timing-function:var(--site-ease,ease-out)]";
