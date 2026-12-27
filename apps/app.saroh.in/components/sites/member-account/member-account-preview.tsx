import type { MemberAccountShows } from "@/lib/member-account/queries";

/** The sample member on the board (FD-VG9-4): made up, never a real one. */
const MEMBER = "Kabir";

/**
 * What a member sees under My account on the business's site, with the
 * switches as they stand: Membership, Coming up (always), Visits, Class
 * pack and Invoices with Pay. Sample words; the site draws it in the
 * business's own look, never Saroh's.
 */
export function MemberAccountPreview({
    settings: s,
    business,
}: {
    settings: MemberAccountShows;
    business: string;
}) {
    return (
        <section
            aria-labelledby="member-account-preview"
            className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4"
        >
            <h2
                id="member-account-preview"
                className="text-sm font-semibold"
                data-ph-unmask=""
            >
                Preview
            </h2>
            <p className="text-xs text-muted-foreground" data-ph-unmask="">
                What {MEMBER} sees under My account on your site.
            </p>
            <div
                className="flex flex-col gap-2 rounded-md border border-border bg-background p-3 text-sm"
                data-ph-unmask=""
            >
                <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                    <span className="truncate font-semibold">
                        {business || "Your business"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                        {MEMBER} A.
                    </span>
                </div>
                <p className="text-xs text-muted-foreground">My account</p>
                <p className="font-semibold">Hi {MEMBER}</p>
                {s.membership ? (
                    <Card title="Membership" tag="18 days left">
                        Coached strength
                        <Line>Unlimited classes · renews 8 Jan</Line>
                    </Card>
                ) : null}
                <Card title="Coming up">
                    Tue 23 Dec · 6:30 am · Morning strength
                    <Line>Move or cancel</Line>
                </Card>
                {s.visits ? (
                    <Card title="Visits">
                        9 in the last 30 days
                        <Line>Last: today, 6:24 am · Sat 20 Dec, 9:02 am</Line>
                    </Card>
                ) : null}
                {s.packs ? (
                    <Card title="Class pack" tag="3 left">
                        Open gym · 10 visits
                        <Line>Ends 31 Jan</Line>
                    </Card>
                ) : null}
                {s.invoices ? (
                    <Card title="Invoices">
                        INV-0042 · Paid 8 Dec
                        <span className="mt-1 flex items-center justify-between gap-2">
                            <span className="text-xs text-muted-foreground">
                                INV-0043 · Due 8 Jan
                            </span>
                            {s.payOnline ? (
                                <span className="rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background">
                                    Pay now
                                </span>
                            ) : null}
                        </span>
                    </Card>
                ) : null}
            </div>
        </section>
    );
}

function Card({
    title,
    tag,
    children,
}: {
    title: string;
    tag?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="rounded-md border border-border p-2.5">
            <p className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground">
                {title}
                {tag ? (
                    <span className="font-medium text-foreground">{tag}</span>
                ) : null}
            </p>
            <div className="mt-1">{children}</div>
        </div>
    );
}

function Line({ children }: { children: React.ReactNode }) {
    return (
        <span className="block text-xs text-muted-foreground">{children}</span>
    );
}
