"use client";

import { Button } from "@saroh/ui/button";
import { CheckRow, SwitchRow } from "@saroh/ui/check-row";
import { Field } from "@saroh/ui/field";
import { FormSheet } from "@saroh/ui/form-sheet";
import { Input } from "@saroh/ui/input";
import { Notice } from "@saroh/ui/notice";
import { OptionSelect } from "@saroh/ui/option-select";
import { TimeSelect } from "@saroh/ui/time-select";
import { showSuccess, showUndo } from "@saroh/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@saroh/ui/toggle-group";
import { Minus, Plus } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { failed } from "@/lib/api/run-action";
import type { BatchCheck, BatchesView } from "@/lib/batches/types";
import { BATCH_DESCRIPTION_MAX } from "@/lib/batches/types";
import {
    useChangeBatch,
    useCheckBatch,
    useMakeBatch,
    useRemoveBatch,
} from "@/lib/batches/use-batches";
import {
    DAY_CHIPS,
    dayChangeWords,
    daysText,
    hhmm,
    minuteOf,
    planIncludes,
    timeText,
    WEEK,
} from "@/lib/batches/words";
import { formatDate } from "@/lib/format/datetime";

export interface MakeDraft {
    serviceId: string;
    name: string;
    description: string;
    days: number[];
    startMinute: number;
    staffId: string | null;
    places: number;
    planIds: string[];
    openForSingles: boolean;
}

const MAKE_FAILED =
    "Couldn't make the batch. Check your connection and try again.";
const NO_COACH = "__class";

/**
 * Make a batch, or change one (FD-VG6-3B): name, class, days, time,
 * coach, places, the memberships that include it, single classes, and
 * what happens to bookings already made — said before saving. Making one
 * asks nothing and says so with Undo; a failed save keeps every field.
 */
export function MakeBatchSheet({
    view,
    draft: start,
    batchId,
    onClose,
    onMade,
}: {
    view: BatchesView;
    draft: MakeDraft;
    batchId?: string;
    onClose: () => void;
    onMade: (id: string) => void;
}) {
    const id = useId();
    const [d, setD] = useState<MakeDraft>(start);
    const [error, setError] = useState<string | null>(null);
    const [check, setCheck] = useState<BatchCheck | null>(null);
    const make = useMakeBatch();
    const change = useChangeBatch();
    const remove = useRemoveBatch();
    const probe = useCheckBatch();
    const cls = view.classes.find((c) => c.id === d.serviceId);
    const coach = view.staff.find((s) => s.id === d.staffId);
    const set = (next: Partial<MakeDraft>) => setD((x) => ({ ...x, ...next }));

    const { mutateAsync: probeAsync } = probe;
    useEffect(() => {
        if (!d.serviceId || d.days.length === 0) return;
        let live = true;
        const t = setTimeout(() => {
            void probeAsync({
                serviceId: d.serviceId,
                days: d.days,
                startMinute: d.startMinute,
                staffId: d.staffId,
            }).then((r) => {
                if (live && r && !failed(r) && "data" in r) {
                    setCheck(r.data);
                }
            });
        }, 300);
        return () => {
            live = false;
            clearTimeout(t);
        };
    }, [d.serviceId, d.days, d.startMinute, d.staffId, probeAsync]);

    async function save() {
        setError(null);
        const body = {
            name: d.name.trim() !== "" ? d.name.trim() : (cls?.name ?? ""),
            // Blank is none: the API keeps null.
            description: d.description.trim(),
            days: d.days,
            staffId: d.staffId,
            places: d.places,
            planIds: d.planIds,
            openForSingles: d.openForSingles,
        };
        if (batchId) {
            const r = await change.mutateAsync({ id: batchId, change: body });
            if (!r || failed(r)) {
                setError(errorOf(r) ?? MAKE_FAILED);
                return;
            }
            onMade(batchId);
            showSuccess(`${body.name} saved.`);
            return;
        }
        const r = await make.mutateAsync({
            ...body,
            serviceId: d.serviceId,
            startMinute: d.startMinute,
        });
        if (!r || failed(r) || !("data" in r)) {
            setError(errorOf(r) ?? MAKE_FAILED);
            return;
        }
        const made = r.data as { id: string; name: string };
        onMade(made.id);
        showUndo(`${made.name} made.`, async () => {
            const back = await remove.mutateAsync({ id: made.id });
            return back !== undefined && !failed(back);
        });
    }

    const noDays = d.days.length === 0;
    const changes =
        batchId && !noDays ? dayChangeWords(start.days, d.days) : [];
    const firstDay = firstDate(d.days, view.timezone);
    const busyDays = check?.busy ?? [];
    return (
        <FormSheet
            id={id}
            open
            title={batchId ? "Change the batch" : "Make a batch"}
            description="A class at the same time on set days. Members join it once and keep their place."
            pending={make.isPending || change.isPending}
            saveLabel={
                noDays ? "No days picked" : batchId ? "Save" : "Make batch"
            }
            savingLabel={batchId ? "Saving…" : "Making…"}
            saveOff={noDays || !d.serviceId}
            footNote={
                noDays ? null : (
                    <span data-ph-mask="">
                        Runs {daysText(d.days)} at {timeText(d.startMinute)}
                        {coach ? ` with ${coach.name.split(" ")[0]}` : ""},{" "}
                        <strong>
                            {d.places} {d.places === 1 ? "place" : "places"}
                        </strong>
                        {firstDay ? `, from ${firstDay}` : ""}.
                    </span>
                )
            }
            fieldsClassName="gap-5"
            onClose={onClose}
            onSubmit={(e) => {
                e.preventDefault();
                return save();
            }}
        >
            {error ? (
                <Notice tone="error" role="alert">
                    {error}
                </Notice>
            ) : null}
            <Field label="Name">
                <Input
                    value={d.name}
                    maxLength={80}
                    placeholder={
                        cls ? suggestedName(cls.name, d.startMinute) : ""
                    }
                    onChange={(e) => set({ name: e.target.value })}
                />
            </Field>
            <Field
                label="Description"
                optional
                // Fixed words and a count, none of the batch's own text.
                data-ph-unmask=""
                hint={`One or two lines under the batch's name on your site. ${d.description.trim().length}/${BATCH_DESCRIPTION_MAX}`}
            >
                <Input
                    value={d.description}
                    maxLength={BATCH_DESCRIPTION_MAX}
                    onChange={(e) => set({ description: e.target.value })}
                />
            </Field>
            <Field label="From class">
                <OptionSelect
                    value={d.serviceId}
                    disabled={!!batchId}
                    onValueChange={(v) => {
                        const c = view.classes.find((x) => x.id === v);
                        set({
                            serviceId: v,
                            places: Math.min(d.places, c?.capacity ?? d.places),
                        });
                    }}
                    options={view.classes.map((c) => ({
                        value: c.id,
                        label: `${c.name} · ${c.durationMinutes} min`,
                    }))}
                />
            </Field>
            <Field label="Days" group>
                <ToggleGroup
                    type="multiple"
                    value={d.days.map(String)}
                    onValueChange={(v) => set({ days: v.map(Number) })}
                    aria-label="Days"
                    className="w-fit flex-wrap justify-start gap-1.5"
                >
                    {WEEK.map((day) => (
                        <ToggleGroupItem
                            key={day}
                            value={String(day)}
                            aria-label={daysText([day])}
                            className="size-11 rounded-lg border border-border text-sm font-medium data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                        >
                            {DAY_CHIPS[day]}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </Field>
            {changes.length > 0 ? (
                <Notice tone="info">{changes.join(" ")}</Notice>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Time">
                    <TimeSelect
                        value={hhmm(d.startMinute)}
                        disabled={!!batchId}
                        stepMinutes={15}
                        onValueChange={(v) => set({ startMinute: minuteOf(v) })}
                    />
                </Field>
                <Field label="Coach">
                    <OptionSelect
                        value={d.staffId ?? NO_COACH}
                        onValueChange={(v) =>
                            set({ staffId: v === NO_COACH ? null : v })
                        }
                        options={[
                            {
                                value: NO_COACH,
                                label: "Whoever takes the class",
                            },
                            ...view.staff.map((s) => ({
                                value: s.id,
                                label: s.name,
                            })),
                        ]}
                    />
                </Field>
            </div>
            {busyDays.length > 0 && coach ? (
                <Notice tone="warning">
                    {coach.name.split(" ")[0]} has{" "}
                    {busyDays
                        .map(
                            (b) =>
                                `${b.what} on ${daysText([b.day])} at ${timeText(d.startMinute)}`,
                        )
                        .join(", ")}
                    . Move it, pick another coach, or leave{" "}
                    {daysText(busyDays.map((b) => b.day))} out.
                </Notice>
            ) : null}
            <Field
                label="Places"
                group
                hint={cls ? `The class has ${cls.capacity}` : undefined}
            >
                <div className="flex items-center gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="One place fewer"
                        disabled={d.places <= 1}
                        onClick={() => set({ places: d.places - 1 })}
                    >
                        <Minus aria-hidden className="size-4" />
                    </Button>
                    <span className="w-8 text-center text-lg font-semibold tabular-nums">
                        {d.places}
                    </span>
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="One place more"
                        disabled={d.places >= (cls?.capacity ?? d.places)}
                        onClick={() => set({ places: d.places + 1 })}
                    >
                        <Plus aria-hidden className="size-4" />
                    </Button>
                </div>
            </Field>
            {view.plans.length > 0 ? (
                <Field
                    label="Included in these memberships"
                    group
                    hint="Unlimited ones too. Members of these join free."
                >
                    <div className="divide-y divide-border rounded-lg border border-border">
                        {view.plans.map((p) => {
                            const whole = planIncludes(p, d.serviceId);
                            return (
                                <CheckRow
                                    key={p.id}
                                    className="min-h-13 px-3 py-2"
                                    checked={
                                        whole !== null ||
                                        d.planIds.includes(p.id)
                                    }
                                    disabled={whole !== null}
                                    onChange={(on) =>
                                        set({
                                            planIds: on
                                                ? [...d.planIds, p.id]
                                                : d.planIds.filter(
                                                      (x) => x !== p.id,
                                                  ),
                                        })
                                    }
                                >
                                    <span
                                        className="block font-medium"
                                        data-ph-mask=""
                                    >
                                        {p.name}
                                    </span>
                                    <span className="block text-sm text-muted-foreground">
                                        {whole ??
                                            (p.classesPerMonth
                                                ? `${p.classesPerMonth} classes a month`
                                                : "Unlimited classes")}
                                    </span>
                                </CheckRow>
                            );
                        })}
                    </div>
                </Field>
            ) : null}
            <SwitchRow
                className="min-h-13"
                checked={d.openForSingles}
                onChange={(on) => set({ openForSingles: on })}
            >
                <span className="min-w-0 flex-1">
                    <span data-ph-unmask="" className="block font-medium">
                        Open for single classes
                    </span>
                    <span
                        data-ph-unmask=""
                        className="block text-sm text-muted-foreground"
                    >
                        Drop-ins and pack holders book a date when a place is
                        free
                    </span>
                </span>
            </SwitchRow>
            {check && check.booked > 0 && !batchId ? (
                <Notice tone="info">
                    {check.booked} {check.booked === 1 ? "person" : "people"}{" "}
                    booked these times in the next 2 weeks. Their bookings stay
                    as they are and show under Single classes. You can ask them
                    to join.
                </Notice>
            ) : null}
        </FormSheet>
    );
}

function errorOf(r: unknown): string | null {
    return r &&
        typeof r === "object" &&
        "error" in r &&
        typeof r.error === "string"
        ? r.error
        : null;
}

/** "Mon 22 Dec": the first of the days from tomorrow, in the class's zone. */
function firstDate(days: number[], zone: string): string | null {
    const now = Date.now();
    for (let i = 1; i <= 7; i += 1) {
        const label = formatDate(new Date(now + i * 86_400_000), zone, {
            weekday: "short",
        });
        if (days.some((d) => label.startsWith(DAY_SHORT[d]))) return label;
    }
    return null;
}

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Evening HIIT class": the part of the day, then the class, its acronyms kept. */
function suggestedName(name: string, startMinute: number): string {
    const part =
        startMinute < 12 * 60
            ? "Morning"
            : startMinute < 17 * 60
              ? "Afternoon"
              : "Evening";
    const rest = /^[A-Z]{2}/.test(name)
        ? name
        : name.charAt(0).toLowerCase() + name.slice(1);
    return `${part} ${rest}`;
}
