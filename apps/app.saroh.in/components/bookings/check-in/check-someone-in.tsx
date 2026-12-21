"use client";

import { Button } from "@saroh/ui/button";
import { RadioCards } from "@saroh/ui/choice-group";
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
import { useState } from "react";

import { PersonSearch } from "@/components/customers/person-search";

import { failed } from "@/lib/api/run-action";
import { clockIn, standingWords } from "@/lib/check-in/today-words";
import type { PersonOptions } from "@/lib/check-in/types";
import {
    useCheckInPerson,
    useMarkPresent,
    usePersonOptions,
    useUndoVisit,
} from "@/lib/check-in/use-check-in";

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
    contactId = null,
}: {
    open: boolean;
    onClose: () => void;
    zone: string;
    /** From a person's page (DEC-316): they are already chosen. */
    contactId?: string | null;
}) {
    const [who, setWho] = useState<string | null>(contactId);
    const [pick, setPick] = useState<string | null>(null);
    const person = usePersonOptions(who);
    const checkIn = useCheckInPerson();
    const mark = useMarkPresent();
    const undoVisit = useUndoVisit();

    const close = () => {
        setWho(contactId);
        setPick(null);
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
                        <div className="overflow-y-auto px-4 pb-4">
                            <PersonSearch
                                open={open}
                                onPick={(r) => {
                                    setWho(r.id);
                                    setPick(null);
                                }}
                                nobody={
                                    <Link
                                        data-ph-unmask=""
                                        href="/commerce/customers?new=1"
                                        className="font-medium underline"
                                    >
                                        Add a customer
                                    </Link>
                                }
                            />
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
