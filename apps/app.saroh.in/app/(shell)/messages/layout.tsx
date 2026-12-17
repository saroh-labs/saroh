import type { ReactNode } from "react";

import { MessagesFrame } from "@/components/messages/messages-frame";
import { ModuleGate } from "@/components/modules/gate/module-gate";
import { requireCan } from "@/lib/access/require-can";
import { requireSession } from "@/lib/session";

/**
 * Messages (DEC-306): the module's gate once for every nested route (a deep
 * link reaches them whatever the menu shows), then who may read them
 * (`message:read`), then the area's frame.
 */
export default async function Layout({ children }: { children: ReactNode }) {
    await requireSession();
    const { denied } = await requireCan("message:read", {
        thing: "your messages",
    });
    return (
        <ModuleGate moduleKey="MESSAGES">
            {denied ?? <MessagesFrame>{children}</MessagesFrame>}
        </ModuleGate>
    );
}
