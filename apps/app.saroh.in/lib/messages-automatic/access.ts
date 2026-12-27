import "server-only";

import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type { AutomaticView } from "./queries";
import { automaticRead } from "./queries";
import { readAutomatic } from "./service";

/** Who may read Automatic messages: `message:read`, as the API asks. */
export async function mayReadAutomatic(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "message:read");
}

type NoAsk = Parameters<typeof automaticRead.options>[1];

export const automaticServer: ServerRead<NoAsk, AutomaticView> = {
    read: automaticRead,
    service: readAutomatic,
};
