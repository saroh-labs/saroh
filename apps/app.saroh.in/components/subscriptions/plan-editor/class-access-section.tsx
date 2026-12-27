"use client";

import { CheckRow } from "@saroh/ui/check-row";
import { RadioCards } from "@saroh/ui/choice-group";
import { PartialRead } from "@saroh/ui/failed-read";
import { showError, showUndo } from "@saroh/ui/toast";
import { useEffect, useRef, useState } from "react";

import { Section } from "@/components/services/service-editor/fields";
import { failed } from "@/lib/api/run-action";
import type { ClassAccess, PlanAccessView } from "@/lib/batches/types";
import { usePlanAccess, useSavePlanAccess } from "@/lib/batches/use-batches";

const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

interface Access {
    access: ClassAccess;
    serviceIds: string[];
    batchIds: string[];
}

/**
 * "Classes it includes" (DEC-315): no classes, every class, or the classes
 * and batches chosen. A plan that includes classes with no monthly limit is
 * unlimited and its members' bookings are "Included in your membership".
 * Saved straight onto the plan as it is picked, with Undo, not through the
 * draft: it decides what members may book, not what buyers read.
 */
export function ClassAccessSection({ planId }: { planId: string }) {
    const query = usePlanAccess(planId);
    const save = useSavePlanAccess();
    const [v, setV] = useState<Access | null>(null);
    // What the plan holds now: a held choice isn't in it.
    const saved = useRef<Access | null>(null);
    const data = query.data;
    useEffect(() => {
        if (!data) return;
        saved.current = accessOf(data);
        setV(saved.current);
    }, [data]);
    if (!data && query.isError) {
        return (
            <Section title="Classes it includes" className="[&>h2]:mb-1">
                <PartialRead
                    things="the classes it includes"
                    so="The plan is as it was."
                    onRetry={() => void query.refetch()}
                />
            </Section>
        );
    }
    if (!data || !v) return null;
    const canEdit = data.canEdit;

    async function put(next: Access, said: string) {
        setV(next);
        // Chosen with nothing ticked would lock every member out: wait.
        if (nothingChosen(next)) return;
        const before = saved.current ?? next;
        const r = await save.mutateAsync({ planId, ...next });
        if (!r || failed(r)) {
            setV(before);
            showError(SAVE_FAILED);
            return;
        }
        saved.current = next;
        showUndo(`${said} Saved.`, async () => {
            setV(before);
            const back = await save.mutateAsync({ planId, ...before });
            if (!back || failed(back)) return false;
            saved.current = before;
            return true;
        });
    }

    const toggle = (list: "serviceIds" | "batchIds", id: string, on: boolean) =>
        void put(
            {
                ...v,
                [list]: on ? [...v[list], id] : v[list].filter((x) => x !== id),
            },
            "Classes changed.",
        );

    return (
        <Section title="Classes it includes" className="[&>h2]:mb-1">
            {data.access === null ? (
                <p
                    data-ph-unmask=""
                    className="text-[12.5px] text-muted-foreground"
                >
                    Not chosen yet.{" "}
                    {data.classesPerMonth
                        ? "Until you choose, members book any class with their classes a month."
                        : "Until you choose, members can't book classes with it online."}
                </p>
            ) : null}
            <RadioCards
                label="Classes it includes"
                className="mt-2"
                value={
                    data.access === null && !nothingChosen(v) ? null : v.access
                }
                disabled={!canEdit}
                onChange={(a) =>
                    void put(
                        { ...v, access: a },
                        a === "NONE"
                            ? "No classes."
                            : a === "ALL"
                              ? "Every class."
                              : "Chosen classes.",
                    )
                }
                options={[
                    {
                        value: "NONE",
                        label: "No classes",
                        note: "For gym floor only. Members pay for classes or use a pack.",
                    },
                    {
                        value: "ALL",
                        label: "Every class",
                        note: data.classesPerMonth
                            ? `Up to ${data.classesPerMonth} a month, every class and batch.`
                            : "Unlimited classes, every batch. Booked as Included in your membership.",
                    },
                    {
                        value: "CHOSEN",
                        label: "Chosen classes and batches",
                        note: "Only the ones you tick below.",
                    },
                ]}
            />
            {canEdit && nothingChosen(v) ? (
                <p
                    role="status"
                    data-ph-unmask=""
                    className="mt-2 text-sm text-foreground"
                >
                    {data.classes.length + data.batches.length > 0
                        ? "Tick at least one class or batch. Until you do, the plan stays as it was."
                        : "There are no classes or batches to tick yet, so the plan stays as it was."}
                </p>
            ) : null}
            {v.access === "CHOSEN" &&
            data.classes.length + data.batches.length > 0 ? (
                <div className="mt-3 divide-y divide-border rounded-lg border border-border">
                    {data.classes.map((c) => (
                        <CheckRow
                            key={c.id}
                            className="min-h-13 px-3 py-2"
                            checked={v.serviceIds.includes(c.id)}
                            disabled={!canEdit}
                            onChange={(on) => toggle("serviceIds", c.id, on)}
                        >
                            <span data-ph-mask="">{c.name}</span>
                            <span
                                data-ph-unmask=""
                                className="block text-sm text-muted-foreground"
                            >
                                Every time of this class
                            </span>
                        </CheckRow>
                    ))}
                    {data.batches.map((b) => (
                        <CheckRow
                            key={b.id}
                            className="min-h-13 px-3 py-2"
                            checked={v.batchIds.includes(b.id)}
                            disabled={!canEdit}
                            onChange={(on) => toggle("batchIds", b.id, on)}
                        >
                            <span data-ph-mask="">{b.name}</span>
                            <span
                                data-ph-unmask=""
                                className="block text-sm text-muted-foreground"
                            >
                                Batch
                            </span>
                        </CheckRow>
                    ))}
                </div>
            ) : null}
        </Section>
    );
}

/** The choice is "chosen" and nothing is. */
const nothingChosen = (a: Access) =>
    a.access === "CHOSEN" && a.serviceIds.length + a.batchIds.length === 0;

function accessOf(d: PlanAccessView): Access {
    return {
        access: d.access ?? (d.classesPerMonth ? "ALL" : "NONE"),
        serviceIds: d.serviceIds,
        batchIds: d.batchIds,
    };
}
