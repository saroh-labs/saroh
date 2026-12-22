import { NewTemplate } from "@/components/messages/templates/template-detail";
import { requireCan } from "@/lib/access/require-can";

/** Messages › Templates › New template (WA3): blank, or `?from=` a copy to fix. */
export const metadata = { title: "New template" };

export default async function NewTemplatePage({
    searchParams,
}: {
    searchParams: Promise<{ from?: string | string[] }>;
}) {
    const [{ from }, { denied }] = await Promise.all([
        searchParams,
        requireCan("comms:manage", { thing: "your templates" }),
    ]);
    if (denied) return denied;
    const id =
        typeof from === "string" && /^[\w-]{1,40}$/.test(from) ? from : null;
    return <NewTemplate from={id} />;
}
