import { HOW_IT_WORKS as W } from "@/content/how-it-works";
import { OG_CONTENT_TYPE, OG_SIZE, ogCard } from "@/lib/og-card";

/** The /features hub's share card. */
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = W.seoTitle;

export default function Image() {
    return ogCard({ eyebrow: "Features", title: "How Saroh works" });
}
