import { HUB_WORDS } from "@/content/solutions-hub";
import { OG_CONTENT_TYPE, OG_SIZE, ogCard } from "@/lib/og-card";

/** The /for hub's share card: the page's own headline. */
const TITLE = `${HUB_WORDS.h1Before} ${HUB_WORDS.h1Mark}`;

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = `Saroh solutions: ${TITLE}`;

export default function Image() {
    return ogCard({ eyebrow: HUB_WORDS.crumb, title: TITLE });
}
