import type { ReactNode } from "react";

import { ModuleGate } from "@/components/modules/gate/module-gate";

/** The email editor needs Emails on (DEC-303, §21). */
export default function EmailsEditorLayout({
    children,
}: {
    children: ReactNode;
}) {
    return <ModuleGate moduleKey="EMAILS">{children}</ModuleGate>;
}
