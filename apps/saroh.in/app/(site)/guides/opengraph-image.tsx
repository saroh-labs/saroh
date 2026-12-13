import { OG_CONTENT_TYPE, OG_SIZE, ogCard } from "@/lib/og-card";

/** The /guides hub's share card. */
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = "Guides for running a small business in India";

export default function Image() {
    return ogCard({ eyebrow: "Guides", title: alt });
}
