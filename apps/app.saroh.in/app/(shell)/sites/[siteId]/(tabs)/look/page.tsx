import { redirect } from "next/navigation";

import { SiteLookContainer } from "@/components/sites/area/site-screens";
import { requireSession } from "@/lib/session";
import { websiteAreaOn } from "@/lib/sites/website-area-switch";

export const metadata = { title: "Look and colours · Website" };

/**
 * Look › Look and colours (owner, 9 Dec 2026): the site's palette and the
 * business's logo, each changed here; the rest of the look is the editor's.
 * With the Website area off it forwards to the editor, where the look
 * lived before. On React Query (DEC-259): read in the browser, where a
 * site that isn't this business's is the not-found page.
 */
export default async function SiteLookPage({
    params,
}: {
    params: Promise<{ siteId: string }>;
}) {
    const { siteId } = await params;
    if (!(await websiteAreaOn())) redirect(`/sites/${siteId}`);
    await requireSession();
    return <SiteLookContainer siteId={siteId} />;
}
