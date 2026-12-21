import { PageHeader } from "@saroh/ui/page-header";
import { TabStrip } from "@saroh/ui/tabs";

import { BOOKINGS_SETUP_TABS } from "@/lib/bookings/setup-tabs";

/**
 * Bookings › Check-in's frame (FD-VG2-5-Settings): Bookings' setup tabs,
 * the title, and Settings | What members see.
 */
export function CheckInFrame({
    tab,
    description,
    children,
}: {
    tab: "settings" | "members";
    description: string;
    children: React.ReactNode;
}) {
    return (
        <div className="min-w-0 space-y-5">
            <TabStrip
                label="Bookings setup"
                tabs={BOOKINGS_SETUP_TABS}
                value="check-in"
            />
            <PageHeader
                holdsData={false}
                breadcrumb={["Bookings"]}
                title="Check-in"
                description={description}
            />
            <TabStrip
                label="Check-in"
                value={tab}
                tabs={[
                    {
                        value: "settings",
                        label: "Settings",
                        href: "/bookings/check-in",
                    },
                    {
                        value: "members",
                        label: "What members see",
                        href: "/bookings/check-in/members",
                    },
                ]}
            />
            {children}
        </div>
    );
}

/** The one line Staff read at the top: why the controls are dimmed. */
export function ReadOnlyLine() {
    return (
        <p
            data-ph-unmask=""
            className="rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm"
        >
            Only the owner or an admin can change check-in settings. Ask them if
            something should change.
        </p>
    );
}
