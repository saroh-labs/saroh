import type { OgCard } from "@saroh/marketing/og-card";
import { ogCard as card } from "@saroh/marketing/og-card";

/** saroh.in's share card: the shared drawing (`@saroh/marketing/og-card`) with this site's address. */
export { HOME_OG_ALT, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/seo";

export const ogCard = (c: Omit<OgCard, "host">) =>
    card({ ...c, host: "saroh.in" });
