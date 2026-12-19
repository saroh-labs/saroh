import { LookScreen } from "@/components/emails/look/look-screen";
import { resolveActiveOrganization } from "@/lib/organizations/service";
import { maySetLogo } from "@/lib/qr/screen";

/** Emails › Look and colours (EMM4): one look for every customer email. */
export const metadata = { title: "Email look" };

export default async function EmailLookPage() {
    const organization = await resolveActiveOrganization();
    return (
        <LookScreen
            businessName={organization?.name ?? "Your business"}
            canSetLogo={maySetLogo(organization)}
        />
    );
}
