import { PageHeader } from "@saroh/ui/page-header";
import { TabStrip } from "@saroh/ui/tabs";

import { BookingTabs } from "@/components/bookings/booking-tabs";
import { DESK_ONLY, PhoneBack } from "@/components/bookings/phone-back";

/**
 * Bookings › Batches' frame (FD-VG6-3B, FD-VG6-4): Bookings' setup tabs,
 * the title, and Batches | Batch settings.
 */
export function BatchesFrame({
    tab,
    description,
    actions,
    children,
}: {
    tab: "batches" | "settings";
    description: string;
    actions?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <div className="min-w-0 space-y-5">
            {tab === "settings" ? (
                <PhoneBack href="/bookings/batches" label="Batches" />
            ) : null}
            <div className={tab === "settings" ? DESK_ONLY : undefined}>
                <BookingTabs open="batches" />
            </div>
            <PageHeader
                holdsData={false}
                breadcrumb={["Bookings"]}
                title={tab === "batches" ? "Batches" : "Batch settings"}
                description={description}
                actions={actions}
            />
            <TabStrip
                className={tab === "settings" ? DESK_ONLY : undefined}
                label="Batches"
                value={tab}
                tabs={[
                    {
                        value: "batches",
                        label: "Batches",
                        href: "/bookings/batches",
                    },
                    {
                        value: "settings",
                        label: "Batch settings",
                        href: "/bookings/batches/settings",
                    },
                ]}
            />
            {children}
        </div>
    );
}
