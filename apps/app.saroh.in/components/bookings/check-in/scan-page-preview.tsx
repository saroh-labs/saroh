import type { CheckInLook } from "@/lib/check-in/types";

/**
 * The page after a scan, as a member sees it (FD-VG2-5-Customise, 7): a
 * sample member, with only the parts the business shows. On the site it
 * is drawn in the business's own look; here, plainly.
 */
export function ScanPagePreview({
    page,
    business,
}: {
    page: CheckInLook["scanPage"];
    business: string;
}) {
    return (
        <section
            aria-label="Preview of the page after a scan"
            className="min-w-0 space-y-2"
        >
            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                Preview · a sample member
            </p>
            <div className="space-y-4 rounded-xl bg-foreground p-6 text-background">
                <p className="text-sm font-semibold uppercase tracking-wide">
                    {business}
                </p>
                <p
                    data-ph-unmask=""
                    className="text-xs uppercase tracking-[0.12em] opacity-80"
                >
                    Checked in · 6:42 pm
                </p>
                <p
                    data-ph-unmask=""
                    className="text-4xl font-extrabold uppercase tracking-tight"
                >
                    You’re in.
                </p>
                {page.greeting ? (
                    <p data-ph-unmask="" className="text-lg font-semibold">
                        Good evening, Kabir.
                    </p>
                ) : null}
                {page.classToday ? (
                    <p
                        data-ph-unmask=""
                        className="border-current/30 rounded-lg border p-3 text-sm"
                    >
                        Your class today: Evening powerlifting, 7:00 pm. Your
                        place is marked Came.
                    </p>
                ) : null}
                {page.daysLeft ? (
                    <p data-ph-unmask="" className="text-sm">
                        Membership: 23 days left · renews 13 Jan.
                    </p>
                ) : null}
                {page.visitsThisMonth ? (
                    <p data-ph-unmask="" className="text-sm">
                        This month: 12 visits.
                    </p>
                ) : null}
                {page.messageOn && page.message.trim() ? (
                    <p className="text-sm">{page.message}</p>
                ) : null}
            </div>
        </section>
    );
}
