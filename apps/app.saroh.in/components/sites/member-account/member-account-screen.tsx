"use client";

import { Badge } from "@saroh/ui/badge";
import { SwitchRow } from "@saroh/ui/check-row";
import { FailedState } from "@saroh/ui/data-state";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { cn } from "@saroh/ui/lib/utils";
import { Segmented } from "@saroh/ui/segmented";
import { showError, showUndo } from "@saroh/ui/toast";
import { Fragment, useState } from "react";

import { PageLoading } from "@/components/shared/page/page-loading";
import { ReadOnlyNote } from "@/components/shared/read-only/read-only-note";
import { runAction } from "@/lib/api/run-action";
import { saveMemberAccount } from "@/lib/member-account/actions";
import type {
    MemberAccountChange,
    MemberAccountShows,
    MemberAccountView,
} from "@/lib/member-account/queries";
import {
    useMemberAccount,
    useMemberAccountPut,
} from "@/lib/member-account/use-member-account";
import { useOrgId } from "@/lib/query/org";

import { MemberAccountPreview } from "./member-account-preview";
import { rowsFor, savedWords } from "./member-account-words";

const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

/**
 * Website › Member account (DEC-312, DEC-316, board FD-VG9-4): what members
 * see in their account on the business's site, one switch each, saved as
 * it is flipped with Undo, beside a preview of My account. Everything is on
 * by default (Recommended); bookings are always shown, staff notes and
 * marks never. Owner and Admin change; anyone else reads, with why.
 */
export function MemberAccountScreen() {
    const q = useMemberAccount();
    if (q.data) return <MemberAccountBody view={q.data} />;
    if (q.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("what members see")}
                onRetry={() => void q.refetch()}
                retrying={q.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="rows"
            width="full"
            bare
            rows={7}
            label="Loading what members see"
        />
    );
}

function MemberAccountBody({ view }: { view: MemberAccountView }) {
    const orgId = useOrgId();
    const put = useMemberAccountPut();
    const [tab, setTab] = useState<"settings" | "preview">("settings");
    const [busy, setBusy] = useState(false);
    const s = view.settings;
    const ro = !view.canChange || busy;

    /** One switch, shown at once; back as it was if the save didn't land. */
    async function change(patch: MemberAccountChange) {
        const before = view;
        const back: MemberAccountChange = {};
        for (const k of Object.keys(patch) as (keyof MemberAccountShows)[]) {
            back[k] = before.settings[k];
        }
        put({ ...before, settings: { ...before.settings, ...patch } });
        const res = await runAction(() => saveMemberAccount(patch, orgId), {
            setBusy,
        });
        if (!res?.ok) {
            put(before);
            if (res) showError(SAVE_FAILED);
            return;
        }
        put(res.data);
        showUndo(savedWords(patch), async () => {
            const undone = await saveMemberAccount(back, orgId);
            if (undone.ok) put(undone.data);
            return undone.ok;
        });
    }

    const settings = (
        <div className="flex min-w-0 flex-col gap-4">
            {!view.canChange ? (
                <ReadOnlyNote
                    why="Only the owner and admins change these, because they change what every member sees."
                    ask="to change one."
                />
            ) : null}
            <Group n={1} title="Shown to members">
                <div className="divide-y divide-border">
                    {/* Bookings, always on, second, as the board orders it. */}
                    {rowsFor(s).map((row, i) => (
                        <Fragment key={row.key}>
                            <SwitchRow
                                checked={s[row.key]}
                                disabled={ro}
                                onChange={(on) =>
                                    void change({ [row.key]: on })
                                }
                                size="default"
                                className={cn(
                                    "min-h-[60px] justify-between py-3",
                                    // Pay sits under Invoices, as the board draws it.
                                    row.key === "payOnline" && "pl-5",
                                )}
                            >
                                <span
                                    className="min-w-0 flex-1 text-base"
                                    data-ph-unmask=""
                                >
                                    <span className="flex flex-wrap items-center gap-2">
                                        <span className="font-medium">
                                            {row.label}
                                        </span>
                                        {/* Our pick is on (DEC-312). */}
                                        {view.recommended[row.key] ? (
                                            <Badge variant="neutral" size="sm">
                                                Recommended
                                            </Badge>
                                        ) : null}
                                    </span>
                                    <span className="mt-0.5 block text-xs text-muted-foreground">
                                        {row.note}
                                        {row.key === "payOnline" &&
                                        !view.paymentsConnected
                                            ? " Not connected yet."
                                            : ""}
                                    </span>
                                </span>
                            </SwitchRow>
                            {i === 0 ? (
                                <FixedRow
                                    label="Bookings, coming up and past"
                                    note="Always shown: members need it to move or cancel."
                                    tag="Always on"
                                />
                            ) : null}
                        </Fragment>
                    ))}
                </div>
            </Group>
            <Group n={2} title="Never shown">
                <div className="divide-y divide-border">
                    <FixedRow
                        label="Staff notes"
                        note="Notes are for your team only. Members never see them, whatever you turn on."
                        tag="Never shown"
                    />
                    <FixedRow
                        label="Marks by staff"
                        note={`"Didn't come" and who marked it stay in the app. Members see only their visits.`}
                        tag="Never shown"
                    />
                </div>
            </Group>
        </div>
    );

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                What members see when they sign in on your site. Each switch
                saves as you flip it.
            </p>
            {/* Phone: Settings or Preview; desk: side by side. */}
            <div className="lg:hidden">
                <Segmented
                    label="Show"
                    block
                    value={tab}
                    onValueChange={setTab}
                    options={[
                        { value: "settings", label: "Settings" },
                        { value: "preview", label: "Preview" },
                    ]}
                />
            </div>
            <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
                <div
                    className={cn(
                        "min-w-0",
                        tab !== "settings" && "max-lg:hidden",
                    )}
                >
                    {settings}
                </div>
                <div
                    className={cn(
                        "min-w-0",
                        tab !== "preview" && "max-lg:hidden",
                    )}
                >
                    <div className="lg:sticky lg:top-4">
                        <MemberAccountPreview
                            settings={s}
                            business={view.business}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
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
    const id = `member-account-group-${n}`;
    return (
        <section
            aria-labelledby={id}
            className="flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-card px-4 py-3"
        >
            <h2 id={id} data-ph-unmask="" className="text-sm font-semibold">
                {title}
            </h2>
            {children}
        </section>
    );
}

/** A row that isn't a choice: always on, or never shown. */
function FixedRow({
    label,
    note,
    tag,
}: {
    label: string;
    note: string;
    tag: string;
}) {
    return (
        <div
            className="flex min-h-[60px] items-center gap-3 py-3"
            data-ph-unmask=""
        >
            <span className="min-w-0 flex-1">
                <span className="block font-medium">{label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                    {note}
                </span>
            </span>
            <Badge variant="neutral" size="sm">
                {tag}
            </Badge>
        </div>
    );
}
