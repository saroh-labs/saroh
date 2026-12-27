import { TemplateDetail } from "@/components/messages/templates/template-detail";

/** One WhatsApp template (WA3): Meta's decision, the preview, copy and delete. */
export const metadata = { title: "Template" };

export default async function TemplatePage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <TemplateDetail id={decodeURIComponent(id)} />;
}
