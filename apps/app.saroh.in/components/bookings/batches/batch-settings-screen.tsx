"use client";

import { Badge } from "@saroh/ui/badge";
import { SwitchRow } from "@saroh/ui/check-row";
import { RadioCards } from "@saroh/ui/choice-group";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { FormSheet } from "@saroh/ui/form-sheet";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Segmented } from "@saroh/ui/segmented";
import { showError, showUndo } from "@saroh/ui/toast";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

import { failed } from "@/lib/api/run-action";
import type {
    BatchOwn,
    BatchRules,
    BatchSettingsView,
    FreedPlace,
    PlacesLeft,
} from "@/lib/batches/types";
import {
    useBatchSettings,
    useChangeBatch,
    useSaveBatchSettings,
} from "@/lib/batches/use-batches";
import {
    daysText,
    FREED_PLACE_OPTIONS,
    PLACES_LEFT_OPTIONS,
    RECOMMENDED_BATCH,
    timeText,
} from "@/lib/batches/words";

import { PageLoading } from "@/components/shared/page/page-loading";

import { BatchesFrame } from "./batches-frame";

const SAVE_FAILED = "Couldn't save. Check your connection and try again.";
const DESCRIPTION =
    "How batches show on your site and how members join. Each choice saves as you make it.";

function rulesOf(v: BatchRules): BatchRules {
    return {
        placesLeft: v.placesLeft,
        dropInPrice: v.dropInPrice,
        pickDays: v.pickDays,
        approval: v.approval,
        packs: v.packs,
        singlesFill: v.singlesFill,
        skipHours: v.skipHours,
        aheadWeeks: v.aheadWeeks,
        freedPlace: v.freedPlace,
    };
}

function Rec({ on, label = "Recommended" }: { on: boolean; label?: string }) {
    return on ? (
        <Badge variant="success" size="sm">
            {label}
        </Badge>
    ) : null;
}

function Group({
    n,
    title,
    children,
}: {
    n: number;
    title: string;
    children: React.ReactNode;
}) {
    return (
        <section aria-labelledby={`bs-${n}`} className="space-y-2">
            <h2
                id={`bs-${n}`}
                data-ph-unmask=""
                className="text-sm font-semibold"
            >
                {title}
            </h2>
            <div className="divide-y divide-border rounded-xl border border-border bg-card">
                {children}
            </div>
        </section>
    );
}

/**
 * Bookings › Batches › Batch settings (FD-VG6-4, DEC-312): how batches show
 * on the site and how members join; one batch may keep its own places
 * left, picking days and approval. Every change saves with Undo; Staff
 * read, dimmed, with the reason.
 */
export function BatchSettingsScreen() {
    const query = useBatchSettings();
    const save = useSaveBatchSettings();
    const [rules, setRules] = useState<BatchRules | null>(null);
    const [open, setOpen] = useState<string | null>(null);
    const [view, setView] = useState<"settings" | "preview">("settings");
    const data = query.data;
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (data) setRules(rulesOf(data));
    }, [data]);

    const frame = (body: React.ReactNode) => (
        <BatchesFrame tab="settings" description={DESCRIPTION}>
            {body}
        </BatchesFrame>
    );
    if (query.isError) {
        return frame(
            <FailedState
                title={couldntLoad("batch settings")}
                onRetry={() => void query.refetch()}
            />,
        );
    }
    if (!data || !rules) {
        return frame(
            <PageLoading
                bare
                width="full"
                shape="rows"
                rows={6}
                label="Loading batch settings"
            />,
        );
    }
    const canEdit = data.canEdit;

    async function change(next: Partial<BatchRules>, said: string) {
        if (!rules) return;
        const before = rules;
        setRules({ ...before, ...next });
        const result = await save.mutateAsync(next);
        if (result === undefined || failed(result)) {
            setRules(before);
            showError(
                result && "error" in result && typeof result.error === "string"
                    ? result.error
                    : SAVE_FAILED,
            );
            return;
        }
        showUndo(`${said} Saved.`, async () => {
            setRules(before);
            const back = await save.mutateAsync(rulesOf(before));
            return back !== undefined && !failed(back);
        });
    }

    const R = RECOMMENDED_BATCH;
    const selected = data.batches.find((b) => b.id === open) ?? null;

    const settings = (
        <div className="min-w-0 space-y-6">
            {canEdit ? null : (
                <p
                    data-ph-unmask=""
                    className="rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm"
                >
                    Only the owner and admins change these, because they change
                    what every member sees. Ask them if something should change.
                </p>
            )}
            <Group n={1} title="On your site">
                <div className="space-y-2 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span data-ph-unmask="" className="font-medium">
                            Show places left
                        </span>
                        <Rec
                            on={rules.placesLeft === R.placesLeft}
                            label="Recommended: always"
                        />
                    </div>
                    <Segmented<PlacesLeft>
                        label="Show places left"
                        value={rules.placesLeft}
                        disabled={!canEdit}
                        onValueChange={(v) =>
                            void change(
                                { placesLeft: v },
                                `Places left: ${PLACES_LEFT_OPTIONS.find((o) => o.value === v)?.label.toLowerCase()}.`,
                            )
                        }
                        options={PLACES_LEFT_OPTIONS.map((o) => ({ ...o }))}
                    />
                    <p
                        data-ph-unmask=""
                        className="text-sm text-muted-foreground"
                    >
                        A full batch always says Full, so visitors can join the
                        waitlist.
                    </p>
                </div>
                <SwitchRow
                    className="min-h-16 px-4 py-3"
                    checked={rules.dropInPrice}
                    disabled={!canEdit}
                    onChange={(on) =>
                        void change(
                            { dropInPrice: on },
                            `Drop-in price ${on ? "shown" : "hidden"}.`,
                        )
                    }
                >
                    <span className="min-w-0 flex-1 text-base">
                        <span className="flex flex-wrap items-center gap-2 font-medium">
                            Show the drop-in price to visitors
                            <Rec on={rules.dropInPrice === R.dropInPrice} />
                        </span>
                        <span
                            data-ph-unmask=""
                            className="block text-sm text-muted-foreground"
                        >
                            Visitors who are not signed in see the single-class
                            price next to &ldquo;members join free&rdquo;.
                        </span>
                    </span>
                </SwitchRow>
            </Group>
            <Group n={2} title="Joining">
                <SwitchRow
                    className="min-h-16 px-4 py-3"
                    checked={rules.pickDays}
                    disabled={!canEdit}
                    onChange={(on) =>
                        void change(
                            { pickDays: on },
                            `Picking days ${on ? "on" : "off"}.`,
                        )
                    }
                >
                    <span className="min-w-0 flex-1 text-base">
                        <span className="flex flex-wrap items-center gap-2 font-medium">
                            Members can pick their days
                            <Rec on={rules.pickDays === R.pickDays} />
                        </span>
                        <span
                            data-ph-unmask=""
                            className="block text-sm text-muted-foreground"
                        >
                            For example Mon, Wed and Fri of a Mon to Fri batch.
                            Memberships with a class limit need this.
                        </span>
                    </span>
                </SwitchRow>
                <SwitchRow
                    className="min-h-16 px-4 py-3"
                    checked={rules.approval}
                    disabled={!canEdit}
                    onChange={(on) =>
                        void change(
                            { approval: on },
                            `Approving joins ${on ? "on" : "off"}.`,
                        )
                    }
                >
                    <span className="min-w-0 flex-1 text-base">
                        <span className="flex flex-wrap items-center gap-2 font-medium">
                            You approve each join
                            <Rec
                                on={rules.approval === R.approval}
                                label="Recommended: off"
                            />
                        </span>
                        <span
                            data-ph-unmask=""
                            className="block text-sm text-muted-foreground"
                        >
                            Off: joins go straight in. On: the member waits for
                            your yes, and you see it on the batch.
                        </span>
                    </span>
                </SwitchRow>
                <div className="space-y-2 px-4 py-3">
                    <span data-ph-unmask="" className="block font-medium">
                        Class packs on a batch
                    </span>
                    <RadioCards
                        label="Class packs on a batch"
                        value={rules.packs}
                        disabled={!canEdit}
                        onChange={(v) =>
                            void change({ packs: v }, "Class packs changed.")
                        }
                        options={[
                            {
                                value: "NEXT",
                                label: (
                                    <span className="flex flex-wrap items-center gap-2">
                                        Book the next classes while credits last
                                        <Rec on={R.packs === "NEXT"} />
                                    </span>
                                ),
                                note: "We tell the member when one credit is left.",
                            },
                            {
                                value: "SINGLES",
                                label: "Class packs for single classes only",
                                note: "Joining a batch then needs a membership.",
                            },
                        ]}
                    />
                </div>
                <SwitchRow
                    className="min-h-16 px-4 py-3"
                    checked={rules.singlesFill}
                    disabled={!canEdit}
                    onChange={(on) =>
                        void change(
                            { singlesFill: on },
                            `Single classes ${on ? "fill" : "don't fill"} free places.`,
                        )
                    }
                >
                    <span className="min-w-0 flex-1 text-base">
                        <span className="flex flex-wrap items-center gap-2 font-medium">
                            Single classes fill free places
                            <Rec on={rules.singlesFill === R.singlesFill} />
                        </span>
                        <span
                            data-ph-unmask=""
                            className="block text-sm text-muted-foreground"
                        >
                            Days a member skips, and places nobody joined, can
                            be booked one class at a time.
                        </span>
                    </span>
                </SwitchRow>
                <div className="space-y-2 px-4 py-3">
                    <span data-ph-unmask="" className="block font-medium">
                        When a place frees up
                    </span>
                    <RadioCards<FreedPlace>
                        label="When a place frees up"
                        value={rules.freedPlace}
                        disabled={!canEdit}
                        onChange={(v) =>
                            void change(
                                { freedPlace: v },
                                v === "OFFER"
                                    ? "Freed places are emailed and held 12 hours."
                                    : "Freed places go to the next person straight away.",
                            )
                        }
                        options={FREED_PLACE_OPTIONS.map((o) => ({
                            value: o.value,
                            label:
                                o.value === R.freedPlace ? (
                                    <span className="flex flex-wrap items-center gap-2">
                                        {o.label}
                                        <Rec on />
                                    </span>
                                ) : (
                                    o.label
                                ),
                            note: o.note,
                        }))}
                    />
                </div>
            </Group>
            <Group n={3} title="Skipping and booking ahead">
                <div className="space-y-2 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span data-ph-unmask="" className="font-medium">
                            Free to skip a day until
                        </span>
                        <Rec
                            on={rules.skipHours === R.skipHours}
                            label="Recommended: 12 hours"
                        />
                    </div>
                    <Segmented
                        label="Free to skip a day until"
                        value={String(rules.skipHours)}
                        disabled={!canEdit}
                        onValueChange={(v) =>
                            void change(
                                { skipHours: Number(v) },
                                `Free to skip until ${v} hours before.`,
                            )
                        }
                        options={[2, 6, 12, 24].map((h) => ({
                            value: String(h),
                            label: `${h} h`,
                        }))}
                    />
                    <p
                        data-ph-unmask=""
                        className="text-sm text-muted-foreground"
                    >
                        before the class. Same as your free-cancel rule for
                        single classes.
                    </p>
                </div>
                <div className="space-y-2 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span data-ph-unmask="" className="font-medium">
                            Book places ahead for
                        </span>
                        <Rec
                            on={rules.aheadWeeks === R.aheadWeeks}
                            label="Recommended: 2 weeks"
                        />
                    </div>
                    <Segmented
                        label="Book places ahead for"
                        value={String(rules.aheadWeeks)}
                        disabled={!canEdit}
                        onValueChange={(v) =>
                            void change(
                                { aheadWeeks: Number(v) },
                                `Places booked ${v} weeks ahead.`,
                            )
                        }
                        options={[2, 4].map((w) => ({
                            value: String(w),
                            label: `${w} weeks`,
                        }))}
                    />
                    <p
                        data-ph-unmask=""
                        className="text-sm text-muted-foreground"
                    >
                        A skipped day frees its place early, and reminders work
                        as for any booking.
                    </p>
                </div>
            </Group>
            <section aria-labelledby="bs-4" className="space-y-2">
                <h2
                    id="bs-4"
                    data-ph-unmask=""
                    className="text-sm font-semibold"
                >
                    Each batch
                </h2>
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    A batch uses these settings unless you give it its own.
                </p>
                {data.batches.length === 0 ? (
                    <EmptyState
                        size="inline"
                        title="No batches yet"
                        description="Add one under Batches."
                    />
                ) : (
                    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                        {data.batches.map((b) => {
                            const own = hasOwn(b.own);
                            return (
                                <li key={b.id}>
                                    <button
                                        type="button"
                                        onClick={() => setOpen(b.id)}
                                        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                                    >
                                        <span className="min-w-0 flex-1 text-base">
                                            <span
                                                className="block font-medium"
                                                data-ph-mask=""
                                            >
                                                {b.name}
                                            </span>
                                            <span
                                                className="block text-sm text-muted-foreground"
                                                data-ph-mask=""
                                            >
                                                {timeText(b.startMinute)} ·{" "}
                                                {b.durationMinutes} min
                                                {b.staffName
                                                    ? ` · ${b.staffName}`
                                                    : ""}{" "}
                                                · {daysText(b.days)}
                                            </span>
                                        </span>
                                        <Badge
                                            variant={own ? "info" : "neutral"}
                                            size="sm"
                                        >
                                            {own
                                                ? "Own settings"
                                                : "Business settings"}
                                        </Badge>
                                        <ChevronRight
                                            aria-hidden
                                            className="size-4 shrink-0"
                                        />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </div>
    );

    return frame(
        <>
            <div className="lg:hidden">
                <Segmented
                    label="Show"
                    value={view}
                    onValueChange={setView}
                    options={[
                        { value: "settings", label: "Settings" },
                        { value: "preview", label: "Preview" },
                    ]}
                    block
                />
            </div>
            <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
                <div className={view === "settings" ? "" : "hidden lg:block"}>
                    {settings}
                </div>
                <div className={view === "preview" ? "" : "hidden lg:block"}>
                    <Preview data={data} rules={rules} />
                </div>
            </div>
            <OwnSheet
                batch={selected}
                rules={rules}
                canEdit={canEdit}
                onClose={() => setOpen(null)}
            />
        </>,
    );
}

function hasOwn(own: BatchOwn): boolean {
    return (
        own.placesLeft !== null ||
        own.pickDays !== null ||
        own.approval !== null ||
        own.freedPlace !== null
    );
}

/** Your Classes page as a visitor or a member sees it with these choices. */
function Preview({
    data,
    rules,
}: {
    data: BatchSettingsView;
    rules: BatchRules;
}) {
    const [who, setWho] = useState<"visitor" | "member">("visitor");
    const shown = data.batches.slice(0, 2);
    return (
        <aside aria-labelledby="bs-5" className="space-y-3 lg:sticky lg:top-4">
            <h2 id="bs-5" data-ph-unmask="" className="text-sm font-semibold">
                Your Classes page
            </h2>
            <Segmented
                label="Seen by"
                value={who}
                onValueChange={setWho}
                options={[
                    { value: "visitor", label: "Not signed in" },
                    { value: "member", label: "Signed in member" },
                ]}
                block
            />
            {shown.length === 0 ? (
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    Your batches show here once you add one.
                </p>
            ) : (
                shown.map((b) => {
                    const places = b.own.placesLeft ?? rules.placesLeft;
                    const pick = b.own.pickDays ?? rules.pickDays;
                    const approval = b.own.approval ?? rules.approval;
                    return (
                        <div
                            key={b.id}
                            className="space-y-1 rounded-xl border border-border bg-card p-4"
                        >
                            <p
                                className="text-[12.5px] text-muted-foreground"
                                data-ph-mask=""
                            >
                                {timeText(b.startMinute)} · {b.durationMinutes}{" "}
                                min
                                {b.staffName ? ` · ${b.staffName}` : ""}
                            </p>
                            <p className="font-semibold" data-ph-mask="">
                                {b.name}
                            </p>
                            <p className="text-sm" data-ph-mask="">
                                {daysText(b.days)}
                            </p>
                            <p data-ph-unmask="" className="text-sm">
                                {who === "member"
                                    ? "Included in your membership"
                                    : rules.dropInPrice
                                      ? "Drop in at the class's price · members join free"
                                      : "Members join free"}
                            </p>
                            <p
                                data-ph-unmask=""
                                className="text-sm text-muted-foreground"
                            >
                                {places === "NEVER"
                                    ? "Places left hidden"
                                    : places === "FEW"
                                      ? "Places left from 5"
                                      : "4 places left"}
                            </p>
                            {pick ? (
                                <p
                                    data-ph-unmask=""
                                    className="text-sm text-muted-foreground"
                                >
                                    Join every day, or pick the days that suit
                                    you.
                                </p>
                            ) : null}
                            {approval ? (
                                <p
                                    data-ph-unmask=""
                                    className="text-sm text-muted-foreground"
                                >
                                    The business confirms your place within a
                                    day.
                                </p>
                            ) : null}
                        </div>
                    );
                })
            )}
        </aside>
    );
}

/** One batch's own settings: places left, picking days, approval and a freed place. */
function OwnSheet({
    batch,
    rules,
    canEdit,
    onClose,
}: {
    batch: BatchSettingsView["batches"][number] | null;
    rules: BatchRules;
    canEdit: boolean;
    onClose: () => void;
}) {
    const change = useChangeBatch();
    const [own, setOwn] = useState<BatchOwn | null>(null);
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setOwn(batch ? batch.own : null);
    }, [batch]);
    if (!batch || !own) {
        return null;
    }
    const business = !hasOwn(own);

    async function put(next: BatchOwn, said: string) {
        if (!batch || !own) return;
        const before = own;
        setOwn(next);
        const r = await change.mutateAsync({ id: batch.id, change: next });
        if (!r || failed(r)) {
            setOwn(before);
            showError(SAVE_FAILED);
            return;
        }
        showUndo(`${said} Saved.`, async () => {
            setOwn(before);
            const back = await change.mutateAsync({
                id: batch.id,
                change: before,
            });
            return back !== undefined && !failed(back);
        });
    }

    const eff = {
        placesLeft: (own.placesLeft ?? rules.placesLeft) as PlacesLeft,
        pickDays: own.pickDays ?? rules.pickDays,
        approval: own.approval ?? rules.approval,
        freedPlace: (own.freedPlace ?? rules.freedPlace) as FreedPlace,
    };
    return (
        <FormSheet
            open
            // Each change saves as it is made (with Undo): nothing to keep.
            dirty={false}
            doneOnly
            onClose={onClose}
            title={batch.name}
            description={`${timeText(batch.startMinute)} · ${batch.durationMinutes} min${batch.staffName ? ` · ${batch.staffName}` : ""} · ${daysText(batch.days)}`}
        >
            <div className="space-y-4">
                <SwitchRow
                    className="min-h-16"
                    checked={business}
                    disabled={!canEdit}
                    onChange={(on) =>
                        void put(
                            on
                                ? {
                                      placesLeft: null,
                                      pickDays: null,
                                      approval: null,
                                      freedPlace: null,
                                  }
                                : {
                                      placesLeft: rules.placesLeft,
                                      pickDays: rules.pickDays,
                                      approval: rules.approval,
                                      freedPlace: rules.freedPlace,
                                  },
                            on
                                ? "Uses the business settings."
                                : "Own settings on.",
                        )
                    }
                >
                    <span className="min-w-0 flex-1 text-base">
                        <span data-ph-unmask="" className="block font-medium">
                            Use the business settings
                        </span>
                        <span
                            data-ph-unmask=""
                            className="block text-sm text-muted-foreground"
                        >
                            Turn off to give this batch its own.
                        </span>
                    </span>
                </SwitchRow>
                <div
                    className={business ? "pointer-events-none opacity-50" : ""}
                    aria-disabled={business}
                >
                    <div className="space-y-2 py-2">
                        <span data-ph-unmask="" className="block font-medium">
                            Show places left
                        </span>
                        <Segmented<PlacesLeft>
                            label="Show places left"
                            value={eff.placesLeft}
                            disabled={business || !canEdit}
                            onValueChange={(v) =>
                                void put(
                                    { ...own, placesLeft: v },
                                    "Places left changed.",
                                )
                            }
                            options={PLACES_LEFT_OPTIONS.map((o) => ({
                                ...o,
                            }))}
                        />
                    </div>
                    <SwitchRow
                        className="min-h-14"
                        checked={eff.pickDays}
                        disabled={business || !canEdit}
                        onChange={(on) =>
                            void put(
                                { ...own, pickDays: on },
                                `Picking days ${on ? "on" : "off"}.`,
                            )
                        }
                    >
                        <span className="min-w-0 flex-1 text-base">
                            <span
                                data-ph-unmask=""
                                className="block font-medium"
                            >
                                Members can pick their days
                            </span>
                        </span>
                    </SwitchRow>
                    <SwitchRow
                        className="min-h-14"
                        checked={eff.approval}
                        disabled={business || !canEdit}
                        onChange={(on) =>
                            void put(
                                { ...own, approval: on },
                                `Approving joins ${on ? "on" : "off"}.`,
                            )
                        }
                    >
                        <span className="min-w-0 flex-1 text-base">
                            <span
                                data-ph-unmask=""
                                className="block font-medium"
                            >
                                You approve each join
                            </span>
                            <span
                                data-ph-unmask=""
                                className="block text-sm text-muted-foreground"
                            >
                                Good for a batch with a trial or a level check.
                            </span>
                        </span>
                    </SwitchRow>
                    <div className="space-y-2 py-2">
                        <span data-ph-unmask="" className="block font-medium">
                            When a place frees up
                        </span>
                        <RadioCards<FreedPlace>
                            label="When a place frees up"
                            value={eff.freedPlace}
                            disabled={business || !canEdit}
                            onChange={(v) =>
                                void put(
                                    { ...own, freedPlace: v },
                                    "When a place frees up changed.",
                                )
                            }
                            options={FREED_PLACE_OPTIONS.map((o) => ({
                                ...o,
                            }))}
                        />
                    </div>
                </div>
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    Prices, packs, skipping and booking ahead stay the same for
                    every batch.
                </p>
            </div>
        </FormSheet>
    );
}
