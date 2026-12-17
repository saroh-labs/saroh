"use client";

import type { EmailLook } from "@saroh/email-blocks";
import { Button } from "@saroh/ui/button";
import { FailedState } from "@saroh/ui/data-state";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { showError, showSuccess } from "@saroh/ui/toast";
import { lostChanges, useLeaveGuard } from "@saroh/ui/use-leave-guard";
import { useState } from "react";

import { PageLoading } from "@/components/shared/page/page-loading";
import { runAction } from "@/lib/api/run-action";
import { CUSTOMER_EMAILS_READ_ONLY } from "@/lib/communications/customer-emails";
import { saveEmailLook } from "@/lib/emails/actions";
import { allRows } from "@/lib/emails/list";
import { changesLine, lookChanges, startingLook } from "@/lib/emails/look-form";
import {
    useEmailDetail,
    useEmailList,
    useEmailsSaved,
} from "@/lib/emails/use-emails";
import { useOrgId } from "@/lib/query/org";

import { LookFields } from "./look-fields";
import { LookPreview } from "./look-preview";

/**
 * Emails › Look and colours (EMM4, ADR-012): one look for every email to
 * the business's customers, settings on the left and the preview on the
 * right (under them on a phone), stepping through every email. Nothing
 * goes until Save, which saves the look and publishes it: the next emails
 * take it, never ones already sent. Discard puts back what was loaded.
 */
export function LookScreen({ businessName }: { businessName: string }) {
    const orgId = useOrgId();
    const saved = useEmailsSaved();
    const list = useEmailList();
    // The preview draws only emails with words to draw; the look reads from any.
    const rows = list.data ? allRows(list.data.groups) : [];
    const drawn = rows.filter((r) => r.editable);
    const keys = (drawn.length ? drawn : rows).map((r) => r.key);
    const [at, setAt] = useState(0);
    const detail = useEmailDetail(keys[at] ?? null);
    const [edit, setEdit] = useState<EmailLook | null>(null);
    const [saving, setSaving] = useState(false);

    const state = detail.data?.look;
    const base = state ? startingLook(state) : null;
    const look = edit ?? base;
    const changes = base && edit ? lookChanges(base, edit) : 0;
    const canChange = list.data?.canChange ?? false;

    const guard = useLeaveGuard({
        dirty: changes > 0,
        lost: lostChanges("your emails' look"),
    });

    if ((list.isError && !list.data) || (detail.isError && !state)) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your emails' look")}
                onRetry={() => {
                    void list.refetch();
                    void detail.refetch();
                }}
                retrying={list.isFetching || detail.isFetching}
            />
        );
    }
    if (!look || !state) {
        return (
            <PageLoading
                shape="panels"
                width="full"
                bare
                rows={2}
                label="Loading your emails' look"
            />
        );
    }

    const save = async () => {
        setSaving(true);
        const res = await runAction(() =>
            saveEmailLook({ look, revision: state.revision }, orgId),
        );
        setSaving(false);
        if (!res) return;
        if (!res.ok) {
            showError(res.error, "Nothing has changed.");
            return;
        }
        setEdit(null);
        guard.release();
        showSuccess("Look saved. Your next emails use it.");
        await saved();
    };

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                One look for every email to your customers. Step through them in
                the preview.
            </p>
            {!canChange ? (
                <p className="text-sm text-muted-foreground">
                    {CUSTOMER_EMAILS_READ_ONLY}
                </p>
            ) : null}
            <div className="grid min-w-0 items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <LookFields
                    look={look}
                    websiteColour={state.default.colour}
                    businessName={businessName}
                    logoUrl={detail.data?.look.brand?.logoUrl ?? null}
                    disabled={!canChange || saving}
                    onChange={setEdit}
                />
                <LookPreview
                    detail={detail.data}
                    look={look}
                    businessName={businessName}
                    at={at}
                    of={keys.length}
                    onStep={(by) =>
                        setAt((i) => (i + by + keys.length) % keys.length)
                    }
                />
            </div>
            {changes > 0 ? (
                <div
                    role="region"
                    aria-label="Unsaved changes"
                    className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-lg bg-foreground px-4 py-3 text-background shadow-lg"
                >
                    <p className="mr-auto text-sm">{changesLine(changes)}</p>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={saving}
                        onClick={() => setEdit(null)}
                    >
                        Discard
                    </Button>
                    <Button
                        type="button"
                        variant="secondary"
                        aria-busy={saving || undefined}
                        disabled={saving}
                        onClick={() => void save()}
                    >
                        {saving ? "Saving…" : "Save"}
                    </Button>
                </div>
            ) : null}
            {guard.dialog}
        </div>
    );
}
