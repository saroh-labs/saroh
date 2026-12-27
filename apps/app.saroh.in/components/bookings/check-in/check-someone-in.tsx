"use client";

import { RadioCards } from "@saroh/ui/choice-group";
import { FormSheet, FormSheetBody, FormSheetFoot } from "@saroh/ui/form-sheet";
import { IntentLink as Link } from "@saroh/ui/intent-link";
import { showError, showUndo } from "@saroh/ui/toast";
import { useState } from "react";

import { PersonSearch } from "@/components/customers/person-search";

import { failed } from "@/lib/api/run-action";
import { clockIn, standingWords } from "@/lib/check-in/today-words";
import type { PersonOptions } from "@/lib/check-in/types";
import {
    useCheckInPerson,
    useMarkPresent,
    usePersonOptions,
    useUndoJoin,
    useUndoVisit,
} from "@/lib/check-in/use-check-in";

interface Option {
    value: string;
    title: string;
    note: string;
    input: {
        bookingId?: string;
        join?: { serviceId: string; startAt: string; uses?: string };
    };
    /** Can't be picked; the note says why. */
    off?: boolean;
    said: string;
}

/** What joining this class uses, as the API will book it. */
function creditWords(
    c: PersonOptions["classes"][number],
    usesCredits: boolean,
): string | null {
    if (c.credit === undefined) return null;
    if (c.free) return "Free";
    if (!usesCredits) return "Uses no credit";
    if (!c.credit) {
        return "No membership or pack covers it, so they pay as for any booking";
    }
    const { kind, name, left } = c.credit;
    if (kind === "PACK") return `Uses 1 of ${left} left on ${name}`;
    return `Included in ${name}${left === null ? "" : `, 1 of ${left} left`}`;
}

/** What the desk can do for this person now, our pick first. */
export function optionsFor(p: PersonOptions, zone: string): Option[] {
    const first = p.name.split(" ")[0] ?? p.name;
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
            note: c.refusal
                ? `${c.credit?.name ?? "Their class pack"} would pay for it. ${c.refusal} Ask the owner or an admin.`
                : [
                      `${c.placesLeft} ${c.placesLeft === 1 ? "place" : "places"} left`,
                      creditWords(c, p.joinUsesCredit),
                  ]
                      .filter(Boolean)
                      .join(" · "),
            off: !!c.refusal,
            input: {
                join: {
                    serviceId: c.serviceId,
                    startAt: c.startAt,
                    ...(c.credit === undefined
                        ? {}
                        : { uses: c.credit?.id ?? "none" }),
                },
            },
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
    const undoJoin = useUndoJoin();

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
            // It may have been refused because this changed.
            void person.refetch();
            return;
        }
        const made = "data" in result ? result.data : null;
        close();
        showUndo(chosen.said, async () => {
            // Joined at the door: the booking this made goes, credit and all.
            if (made?.bookingId && chosen.input.join) {
                const back = await undoJoin.mutateAsync({
                    bookingId: made.bookingId,
                });
                return back !== undefined && !failed(back);
            }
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

    const first = person.data?.name.split(" ")[0];
    return (
        <FormSheet
            open={open}
            bottomOnPhone
            dirty={false}
            onClose={close}
            title={
                who === null
                    ? "Check someone in"
                    : person.data
                      ? `Check in ${person.data.name}`
                      : "Check in"
            }
            description={
                who === null
                    ? "Find them by name or phone."
                    : person.data
                      ? person.data.alreadyInAt
                          ? `${standingWords(person.data.standing)} · already in at ${clockIn(person.data.alreadyInAt, zone)}`
                          : standingWords(person.data.standing)
                      : "Loading…"
            }
        >
            {who === null ? (
                <>
                    <FormSheetBody>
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
                    </FormSheetBody>
                    <FormSheetFoot doneOnly doneLabel="Cancel" doneQuiet />
                </>
            ) : (
                <>
                    <FormSheetBody>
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
                                    disabled: o.off,
                                }))}
                            />
                        ) : null}
                    </FormSheetBody>
                    <FormSheetFoot
                        onBack={() => setWho(null)}
                        saveLabel={first ? `Check in ${first}` : "Check in"}
                        savingLabel="Checking in…"
                        saveOff={!chosen}
                        pending={checkIn.isPending}
                        onSubmit={() => confirm()}
                    />
                </>
            )}
        </FormSheet>
    );
}
