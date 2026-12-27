import "server-only";

import { activeOrganizationOnce } from "@/lib/organizations/service";

/** The open business's name, for the poster's preview. */
export async function organizationName(): Promise<string> {
    return (await activeOrganizationOnce())?.name ?? "";
}
