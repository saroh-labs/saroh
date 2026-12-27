import { PageHeader } from "@saroh/ui/page-header";
import { TabStrip } from "@saroh/ui/tabs";

import { BookingTabs } from "@/components/bookings/booking-tabs";
import { DESK_ONLY, PhoneBack } from "@/components/bookings/phone-back";
import { ReadOnlyNote } from "@/components/shared/read-only/read-only-note";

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
            {/* A sub-page goes back on a phone (FD-VG2-5-Customise). The
                settings keep the strip: it is how a phone reaches Batches
                and Reminders. */}
            {tab === "members" ? (
                <PhoneBack href="/bookings/check-in" label="Check-in" />
            ) : null}
            <div className={tab === "members" ? DESK_ONLY : undefined}>
                <BookingTabs open="check-in" />
            </div>
            <PageHeader
                holdsData={false}
                breadcrumb={["Bookings"]}
                title="Check-in"
                description={description}
            />
            <TabStrip
                className={tab === "members" ? DESK_ONLY : undefined}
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
        <ReadOnlyNote why="Only the owner or an admin can change check-in settings." />
    );
}
