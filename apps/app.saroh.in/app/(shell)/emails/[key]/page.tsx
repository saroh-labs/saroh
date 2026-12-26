import { EmailDetailScreen } from "@/components/emails/email-detail";
import { resolveActiveOrganization } from "@/lib/organizations/service";

/**
 * One email (EMV-E Detail): how it looks, when it goes, its subject and
 * wording, and its actions. A phone reaches it from the list; on the desk
 * the row's ⋯ holds the same actions.
 */
export const metadata = { title: "Email" };

export default async function EmailPage({
    params,
}: {
    params: Promise<{ key: string }>;
}) {
    const [{ key }, organization] = await Promise.all([
        params,
        resolveActiveOrganization(),
    ]);
    return (
        <EmailDetailScreen
            emailKey={decodeURIComponent(key)}
            businessName={organization?.name ?? "Your business"}
        />
    );
}
