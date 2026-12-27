import type { ReactNode } from "react";

import { EmailsFrame } from "@/components/emails/emails-frame";
import { ModuleGate } from "@/components/modules/gate/module-gate";
import { requireCan } from "@/lib/access/require-can";
import { requireSession } from "@/lib/session";

/**
 * Emails (DEC-303): the module's gate once for every nested route (a deep
 * link reaches them whatever the menu shows), then who may read them
 * (`message:read`), then the area's frame. The editor's route
 * (`/emails/edit/<key>`) is another unit's and draws its own frame.
 */
export default async function Layout({ children }: { children: ReactNode }) {
    await requireSession();
    const { denied } = await requireCan("message:read", {
        thing: "your emails",
    });
    return (
        <ModuleGate moduleKey="EMAILS">
            {denied ?? <EmailsFrame>{children}</EmailsFrame>}
        </ModuleGate>
    );
}
