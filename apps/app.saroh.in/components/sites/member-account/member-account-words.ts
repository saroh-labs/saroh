import type {
    MemberAccountChange,
    MemberAccountShows,
} from "@/lib/member-account/queries";

/** The switches on the board (FD-VG9-4), in its order, with its words. */
export const SHOWN_ROWS: readonly {
    key: keyof MemberAccountShows;
    label: string;
    note: string;
}[] = [
    {
        key: "membership",
        label: "Membership and days left",
        note: "Plan name, days left and when it renews.",
    },
    {
        key: "visits",
        label: "Visits",
        note: "Each check-in from the last 3 months, with the total for 30 days.",
    },
    {
        key: "packs",
        label: "Class pack balance",
        note: "Credits left and when they end.",
    },
    {
        key: "invoices",
        label: "Invoices and payments",
        note: "Paid and due invoices, each with its PDF.",
    },
    {
        key: "payOnline",
        label: "Pay what's due online",
        note: "A Pay button on a due invoice. Needs online payments connected.",
    },
];

/** "Visits hidden from members." / "Visits shown to members." */
export function savedWords(change: MemberAccountChange): string {
    const [key, on] = Object.entries(change)[0] ?? [];
    const row = SHOWN_ROWS.find((r) => r.key === key);
    if (!row) return "Saved.";
    return `${row.label} ${on ? "shown to" : "hidden from"} members.`;
}

/** The rows a business sees: Pay only while invoices are shown. */
export function rowsFor(settings: MemberAccountShows) {
    return SHOWN_ROWS.filter((r) => r.key !== "payOnline" || settings.invoices);
}
