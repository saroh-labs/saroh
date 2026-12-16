import type { ReactNode } from "react";

import { ModuleGate } from "@/components/modules/gate/module-gate";

/** The site and post editors need Website on (§21), as the group's layout once said for all. */
export default function SitesEditorLayout({
    children,
}: {
    children: ReactNode;
}) {
    return <ModuleGate moduleKey="WEBSITE">{children}</ModuleGate>;
}
