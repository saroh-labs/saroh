"use client";

import { Button } from "@saroh/ui/button";
import { ChipGroup } from "@saroh/ui/choice-group";
import { FailedState } from "@saroh/ui/data-state";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@saroh/ui/sheet";
import { Skeleton } from "@saroh/ui/skeleton";
import { useState } from "react";

import { clockIn } from "@/lib/check-in/today-words";
import type { VisitLine, VisitsOfContact } from "@/lib/check-in/types";
import { useContactVisits } from "@/lib/check-in/use-check-in";
import { formatDate } from "@/lib/format/datetime";

type Kind = "all" | "class" | "visit" | "no";

function dayLine(iso: string, zone: string): string {
    return formatDate(iso, zone, { weekday: "short", year: "never" });
}

function howLine(l: VisitLine): string {
    if (l.state === "notmarked") return "nobody marked it";
    if (l.how === "QR") return "scanned the QR";
    if (l.how === "KIOSK") return "scanned the tablet";
    if (l.state === "no") return l.by ? `marked by ${l.by}` : "marked by hand";
    return l.by ? `checked in by ${l.by}` : "checked in by hand";
}

const STATE: Record<VisitLine["state"], string> = {
    came: "Came",
    no: "Didn’t come",
    notmarked: "Not marked",
};

function Lines({ lines, zone }: { lines: VisitLine[]; zone: string }) {
    return (
        <ul className="divide-y divide-border">
            {lines.map((l) => (
                <li
                    key={l.key}
                    className="flex min-h-14 items-center gap-3 py-2 text-sm"
                >
                    <span className="w-24 shrink-0">
                        <span className="block font-medium">
                            {dayLine(l.at, zone)}
                        </span>
                        <span className="block text-muted-foreground">
                            {clockIn(l.at, zone)}
                        </span>
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block font-medium">
                            {l.kind === "visit"
                                ? "Gym visit"
                                : (l.name ?? "Class")}
                        </span>
                        <span className="block text-muted-foreground">
                            {howLine(l)}
                        </span>
                    </span>
                    <span
                        className={
                            l.state === "came"
                                ? "rounded-full bg-success-subtle px-2.5 py-1 text-xs font-semibold text-success-subtle-foreground"
                                : "rounded-full bg-muted px-2.5 py-1 text-xs font-semibold"
                        }
                    >
                        {STATE[l.state]}
                    </span>
                </li>
            ))}
        </ul>
    );
}

/** The 12-week chart: one bar a week, classes and gym visits together. */
function Weeks({ weeks }: { weeks: number[] }) {
    const top = Math.max(1, ...weeks);
    return (
        <figure className="space-y-1">
            <figcaption
                data-ph-unmask=""
                className="text-sm text-muted-foreground"
            >
                Visits per week, last 12 weeks
            </figcaption>
            <div
                role="img"
                aria-label={`Visits per week, oldest first: ${weeks.join(", ")}`}
                className="flex h-20 items-end gap-1"
            >
                {weeks.map((n, i) => (
                    <span
                        // Weeks have no id: their place is what they are.
                        key={i}
                        className={
                            i === weeks.length - 1
                                ? "flex-1 rounded-sm bg-foreground"
                                : "flex-1 rounded-sm bg-muted-foreground/40"
                        }
                        style={{ height: `${Math.max(4, (n / top) * 100)}%` }}
                    />
                ))}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
                <span data-ph-unmask="">12 weeks ago</span>
                <span data-ph-unmask="">This week</span>
            </div>
        </figure>
    );
}

/**
 * A person's visits on their page (FD-VG2-4-Visits, variant B): visits in
 * the last 30 days, Came / Didn't come / Not marked for the classes they
 * booked, a 12-week chart and the latest visits; See all opens every
 * visit in a sheet. "Not marked" is never counted as a no-show.
 */
export function VisitsCard({
    contactId,
    zone,
}: {
    contactId: string;
    zone: string;
}) {
    const query = useContactVisits(contactId, false);
    const [all, setAll] = useState(false);
    const v = query.data;
    return (
        <section
            aria-labelledby="visits-title"
            className="space-y-4 rounded-xl border border-border bg-card p-4"
        >
            <h2 data-ph-unmask="" id="visits-title" className="font-semibold">
                Visits
            </h2>
            {query.isError ? (
                <FailedState
                    title="Visits didn’t load."
                    onRetry={() => void query.refetch()}
                />
            ) : !v ? (
                <div className="space-y-2" aria-busy>
                    <Skeleton className="h-6 w-1/3" />
                    <Skeleton className="h-20 w-full" />
                </div>
            ) : v.total === 0 && v.lines.length === 0 ? (
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    No visits yet. They show here when they scan the poster or
                    the desk checks them in.
                </p>
            ) : (
                <Body v={v} zone={zone} onAll={() => setAll(true)} />
            )}
            <AllVisits
                open={all}
                onClose={() => setAll(false)}
                contactId={contactId}
                zone={zone}
            />
        </section>
    );
}

function Body({
    v,
    zone,
    onAll,
}: {
    v: VisitsOfContact;
    zone: string;
    onAll: () => void;
}) {
    return (
        <>
            {v.lastCameAt ? (
                <p className="text-sm text-muted-foreground">
                    Last came {dayLine(v.lastCameAt, zone)},{" "}
                    {clockIn(v.lastCameAt, zone)}
                </p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
                <div>
                    <p
                        data-ph-unmask=""
                        className="text-sm text-muted-foreground"
                    >
                        Visits, last 30 days
                    </p>
                    <p className="text-3xl font-semibold tabular-nums">
                        {v.last30}
                    </p>
                    <p className="text-sm text-muted-foreground">
                        {v.total} in all
                    </p>
                </div>
                <div>
                    <p
                        data-ph-unmask=""
                        className="text-sm text-muted-foreground"
                    >
                        Classes they booked
                    </p>
                    <p className="text-sm">
                        <span className="font-semibold tabular-nums">
                            {v.classes.came}
                        </span>{" "}
                        came ·{" "}
                        <span className="font-semibold tabular-nums">
                            {v.classes.no}
                        </span>{" "}
                        didn’t come ·{" "}
                        <span className="font-semibold tabular-nums">
                            {v.classes.notMarked}
                        </span>{" "}
                        not marked
                    </p>
                </div>
            </div>
            <Weeks weeks={v.weeks} />
            <div>
                <h3 data-ph-unmask="" className="text-sm font-semibold">
                    Recent visits
                </h3>
                <Lines lines={v.lines} zone={zone} />
            </div>
            {v.more || v.total > v.lines.length ? (
                <Button variant="outline" onClick={onAll}>
                    See all visits
                </Button>
            ) : null}
        </>
    );
}

function AllVisits({
    open,
    onClose,
    contactId,
    zone,
}: {
    open: boolean;
    onClose: () => void;
    contactId: string;
    zone: string;
}) {
    const [kind, setKind] = useState<Kind>("all");
    return (
        <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
            <SheetContent side="right" className="w-full sm:max-w-lg">
                <SheetHeader>
                    <SheetTitle>All visits</SheetTitle>
                    <SheetDescription>
                        Classes, gym visits and classes they didn’t come to.
                    </SheetDescription>
                </SheetHeader>
                <div className="space-y-3 overflow-y-auto px-4 pb-4">
                    <ChipGroup
                        label="Show"
                        value={kind}
                        onChange={setKind}
                        choices={[
                            { value: "all", label: "All" },
                            { value: "class", label: "Classes" },
                            { value: "visit", label: "Gym visits" },
                            { value: "no", label: "Didn’t come" },
                        ]}
                    />
                    {open ? (
                        <AllLines
                            contactId={contactId}
                            zone={zone}
                            kind={kind}
                        />
                    ) : null}
                </div>
            </SheetContent>
        </Sheet>
    );
}

function AllLines({
    contactId,
    zone,
    kind,
}: {
    contactId: string;
    zone: string;
    kind: Kind;
}) {
    const query = useContactVisits(contactId, true);
    if (query.isError) {
        return (
            <FailedState
                title="Visits didn’t load."
                onRetry={() => void query.refetch()}
            />
        );
    }
    if (!query.data) return <Skeleton className="h-40 w-full" />;
    const lines = query.data.lines.filter((l) =>
        kind === "all"
            ? true
            : kind === "no"
              ? l.state === "no"
              : l.kind === kind,
    );
    return lines.length === 0 ? (
        <p data-ph-unmask="" className="text-sm text-muted-foreground">
            Nothing here.
        </p>
    ) : (
        <Lines lines={lines} zone={zone} />
    );
}
