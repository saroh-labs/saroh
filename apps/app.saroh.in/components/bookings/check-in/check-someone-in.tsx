"use client";

import { Button } from "@saroh/ui/button";
import { RadioCards } from "@saroh/ui/choice-group";
import { Input } from "@saroh/ui/input";
import { IntentLink as Link } from "@saroh/ui/intent-link";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from "@saroh/ui/sheet";
import { showError, showUndo } from "@saroh/ui/toast";
import { ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";

import { failed } from "@/lib/api/run-action";
import { clockIn, initials, standingWords } from "@/lib/check-in/today-words";
import type { PersonOptions } from "@/lib/check-in/types";
import {
    useCheckInPerson,
    useMarkPresent,
    usePersonOptions,
    useUndoVisit,
} from "@/lib/check-in/use-check-in";
import { findCustomers } from "@/lib/customers/actions";
import type { CustomerSearchResult } from "@/lib/customers/picker";

interface Option {
    value: string;
    title: string;
    note: string;
    input: {
        bookingId?: string;
        join?: { serviceId: string; startAt: string };
    };
    said: string;
}

/** What the desk can do for this person now, our pick first. */
export function optionsFor(p: PersonOptions, zone: string): Option[] {
    const first = p.name.split(" ")[0] ?? p.name;
    const credit =
        p.standing.kind === "PACK"
            ? p.joinUsesCredit
                ? `Uses 1 of ${p.standing.left} credits`
                : "Uses no credit"
            : p.standing.kind === "MEMBERSHIP"
              ? `Included in ${p.standing.name}`
              : "Pays as any booking does";
    return [
        ...p.booked.map((b) => ({
            value: `b:${b.bookingId}`,
            title: `${b.name} ${clockIn(b.startAt, zone)}`,
            note: "Their booking · marks their place",
            input: { bookingId: b.bookingId },
            said: `${first} checked in for ${b.name}`,
        })),
        {
            value: "visit",
            title: p.booked.length > 0 ? "Gym visit only" : "Gym visit",
            note: "Uses nothing",
            input: {},
            said: `${first} checked in · gym visit`,
        },
        ...p.classes.map((c) => ({
            value: `j:${c.serviceId}:${c.startAt}`,
            title: `Join ${c.name} ${clockIn(c.startAt, zone)}`,
            note: `${c.placesLeft} ${c.placesLeft === 1 ? "place" : "places"} left · ${credit}`,
            input: { join: { serviceId: c.serviceId, startAt: c.startAt } },
            said: `${first} joined ${c.name}`,
        })),
    ];
}

/**
 * "Check someone in" (FD-VG2-3-Today-Flow): find them by name or phone,
 * then what they are here for: their booked class, a gym visit, or a
 * class they join at the door (a booking, which uses a credit as any
 * booking does). Undo for 10 seconds.
 */
export function CheckSomeoneIn({
    open,
    onClose,
    zone,
}: {
    open: boolean;
    onClose: () => void;
    zone: string;
}) {
    const [q, setQ] = useState("");
    const [results, setResults] = useState<CustomerSearchResult[] | null>(null);
    const [searchFailed, setSearchFailed] = useState(false);
    const [who, setWho] = useState<string | null>(null);
    const [pick, setPick] = useState<string | null>(null);
    const person = usePersonOptions(who);
    const checkIn = useCheckInPerson();
    const mark = useMarkPresent();
    const undoVisit = useUndoVisit();

    useEffect(() => {
        if (!open) return;
        let live = true;
        const t = setTimeout(() => {
            findCustomers(q).then(
                (r) => {
                    if (!live) return;
                    setSearchFailed(!r.ok);
                    setResults(r.ok ? r.results : []);
                },
                () => live && setSearchFailed(true),
            );
        }, 200);
        return () => {
            live = false;
            clearTimeout(t);
        };
    }, [q, open]);

    const close = () => {
        setWho(null);
        setPick(null);
        setQ("");
        onClose();
    };
    const options = person.data ? optionsFor(person.data, zone) : [];
    const chosen = options.find((o) => o.value === (pick ?? options[0]?.value));

    async function confirm() {
        if (!who || !chosen) return;
        const result = await checkIn.mutateAsync({
            contactId: who,
            ...chosen.input,
        });
        if (result === undefined) return;
        if (failed(result)) {
            showError(
                "error" in result && typeof result.error === "string"
                    ? result.error
                    : "Didn’t save. Try again.",
            );
            return;
        }
        const made = "data" in result ? result.data : null;
        close();
        showUndo(chosen.said, async () => {
            if (made?.bookingId) {
                const back = await mark.mutateAsync({
                    bookingId: made.bookingId,
                    outcome: null,
                });
                return back !== undefined && !failed(back);
            }
            if (made?.visitId) {
                const back = await undoVisit.mutateAsync({
                    visitId: made.visitId,
                });
                return back !== undefined && !failed(back);
            }
            return false;
        });
    }

    return (
        <Sheet open={open} onOpenChange={(o) => !o && close()}>
            <SheetContent
                side="bottom"
                className="max-h-[90dvh] sm:mx-auto sm:max-w-lg"
            >
                {who === null ? (
                    <>
                        <SheetHeader>
                            <SheetTitle>Check someone in</SheetTitle>
                            <SheetDescription>
                                Find them by name or phone.
                            </SheetDescription>
                        </SheetHeader>
                        <div className="space-y-3 overflow-y-auto px-4 pb-4">
                            <Input
                                autoFocus
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder="Name or phone"
                                aria-label="Name or phone"
                            />
                            {searchFailed ? (
                                <p
                                    data-ph-unmask=""
                                    className="text-sm text-destructive"
                                >
                                    Couldn’t search. Try again.
                                </p>
                            ) : results?.length === 0 && q.trim() ? (
                                <p className="text-sm text-muted-foreground">
                                    Nobody by that name or number.{" "}
                                    <Link
                                        data-ph-unmask=""
                                        href="/commerce/customers?new=1"
                                        className="font-medium underline"
                                    >
                                        Add a customer
                                    </Link>
                                </p>
                            ) : (
                                <ul className="divide-y divide-border">
                                    {(results ?? []).map((r) => {
                                        const name =
                                            r.name ??
                                            r.email ??
                                            r.phone ??
                                            "Someone";
                                        return (
                                            <li key={r.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setWho(r.id);
                                                        setPick(null);
                                                    }}
                                                    className="flex min-h-14 w-full items-center gap-3 px-1 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    <span
                                                        aria-hidden
                                                        className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-semibold"
                                                    >
                                                        {initials(name)}
                                                    </span>
                                                    <span className="min-w-0">
                                                        <span className="block font-medium">
                                                            {name}
                                                        </span>
                                                        <span className="block truncate text-sm text-muted-foreground">
                                                            {r.phone ??
                                                                r.email ??
                                                                ""}
                                                        </span>
                                                    </span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    </>
                ) : (
                    <>
                        <SheetHeader>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="w-fit"
                                onClick={() => setWho(null)}
                            >
                                <ChevronLeft aria-hidden />
                                Back
                            </Button>
                            <SheetTitle>
                                {person.data
                                    ? `Check in ${person.data.name}`
                                    : "Check in"}
                            </SheetTitle>
                            <SheetDescription>
                                {person.data
                                    ? person.data.alreadyInAt
                                        ? `${standingWords(person.data.standing)} · already in at ${clockIn(person.data.alreadyInAt, zone)}`
                                        : standingWords(person.data.standing)
                                    : "Loading…"}
                            </SheetDescription>
                        </SheetHeader>
                        <div className="overflow-y-auto px-4 pb-2">
                            {person.isError ? (
                                <p
                                    data-ph-unmask=""
                                    className="text-sm text-destructive"
                                >
                                    Couldn’t load what they can do. Try again.
                                </p>
                            ) : person.data ? (
                                <RadioCards
                                    label="What are they here for?"
                                    value={chosen?.value ?? null}
                                    onChange={setPick}
                                    options={options.map((o) => ({
                                        value: o.value,
                                        label: o.title,
                                        note: o.note,
                                    }))}
                                />
                            ) : null}
                        </div>
                        <SheetFooter>
                            <Button
                                data-ph-mask=""
                                className="w-full"
                                disabled={!chosen || checkIn.isPending}
                                onClick={() => void confirm()}
                            >
                                {person.data
                                    ? `Check in ${person.data.name.split(" ")[0]}`
                                    : "Check in"}
                            </Button>
                        </SheetFooter>
                    </>
                )}
            </SheetContent>
        </Sheet>
    );
}
