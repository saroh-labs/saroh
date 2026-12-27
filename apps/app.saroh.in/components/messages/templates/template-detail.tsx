"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { ConfirmDialog } from "@saroh/ui/confirm-dialog";
import { FailedState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Notice } from "@saroh/ui/notice";
import { showSuccess } from "@saroh/ui/toast";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ViewerDate } from "@/components/shared/dates/viewer-date";
import { PageLoading } from "@/components/shared/page/page-loading";
import { deleteTemplate } from "@/lib/messages/template-actions";
import { useOrgId } from "@/lib/query/org";
import {
    categoryWords,
    draftFromRow,
    EMPTY_DRAFT,
    humanName,
    languageLabel,
    needsFix,
    previewOfComponents,
    rejectedWords,
    statusWords,
} from "@/lib/whatsapp-templates/form";
import type { TemplateRow } from "@/lib/whatsapp-templates/queries";
import {
    useTemplate,
    useTemplateList,
    useTemplatesChanged,
} from "@/lib/whatsapp-templates/use-templates";

import { TemplateBuilder } from "./template-builder";
import { TemplatePhone } from "./template-phone";
import { ConnectWhatsAppFirst } from "./templates-screen";

function Loaded({
    id,
    children,
}: {
    id: string;
    children: (t: TemplateRow, canChange: boolean) => React.ReactNode;
}) {
    const t = useTemplate(id);
    const list = useTemplateList();
    if (t.data && list.data)
        return <>{children(t.data, list.data.canChange)}</>;
    if (t.isError || list.isError) {
        return (
            <FailedState
                size="panel"
                title={couldntLoad("this template")}
                onRetry={() => void Promise.all([t.refetch(), list.refetch()])}
                retrying={t.isFetching || list.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="detail"
            width="full"
            bare
            label="Loading the template"
        />
    );
}

/** One template (WA3): Meta's decision and why, the preview, and what can be done. */
export function TemplateDetail({ id }: { id: string }) {
    return (
        <Loaded id={id}>
            {(t, canChange) => <DetailView t={t} canChange={canChange} />}
        </Loaded>
    );
}

/** New template: blank, or a copy of one to fix (`?from=`). */
export function NewTemplate({ from }: { from: string | null }) {
    const list = useTemplateList();
    if (list.data && !list.data.channel) return <ConnectWhatsAppFirst />;
    if (!from) {
        return list.data || list.isError ? (
            <TemplateBuilder initial={EMPTY_DRAFT} />
        ) : (
            <PageLoading shape="detail" width="full" bare label="Loading" />
        );
    }
    return (
        <Loaded id={from}>
            {(t) => (
                <TemplateBuilder
                    initial={{
                        ...draftFromRow(t),
                        label: `${humanName(t.name)} 2`,
                    }}
                />
            )}
        </Loaded>
    );
}

function DetailView({ t, canChange }: { t: TemplateRow; canChange: boolean }) {
    const [confirm, setConfirm] = useState(false);
    const orgId = useOrgId();
    const changed = useTemplatesChanged();
    const router = useRouter();
    const status = statusWords(t.status);
    const reason = rejectedWords(t.rejectedReason);
    const moved = t.previousCategory && t.previousCategory !== t.category;

    return (
        <div className="grid min-w-0 items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-4">
                <IntentLink
                    href="/messages/templates"
                    className="text-sm text-muted-foreground hover:text-foreground"
                >
                    ← Templates
                </IntentLink>
                <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-semibold">
                        {humanName(t.name)}
                    </h2>
                    <Badge variant={status.tone} dot>
                        {status.label}
                    </Badge>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                    <dt data-ph-unmask="" className="text-muted-foreground">
                        Kind
                    </dt>
                    <dd>{categoryWords(t.category)}</dd>
                    <dt data-ph-unmask="" className="text-muted-foreground">
                        Language
                    </dt>
                    <dd>{languageLabel(t.language)}</dd>
                    <dt data-ph-unmask="" className="text-muted-foreground">
                        Meta's name
                    </dt>
                    <dd className="break-all">{t.name}</dd>
                    {t.quality ? (
                        <>
                            <dt
                                data-ph-unmask=""
                                className="text-muted-foreground"
                            >
                                Quality
                            </dt>
                            <dd>{humanName(t.quality.toLowerCase())}</dd>
                        </>
                    ) : null}
                    <dt data-ph-unmask="" className="text-muted-foreground">
                        Updated
                    </dt>
                    <dd>
                        <ViewerDate iso={t.updatedAt} />
                    </dd>
                </dl>
                {t.status === "PAUSED" && t.pausedUntil ? (
                    <Notice tone="warning" title="Paused by Meta">
                        Too many people blocked or reported it. It can be sent
                        again after{" "}
                        <ViewerDate iso={t.pausedUntil} variant="datetime" />.
                    </Notice>
                ) : null}
                {reason ? (
                    <Notice tone="error" title="Meta said no">
                        {reason} Make a copy, fix it and send it again.
                    </Notice>
                ) : null}
                {moved ? (
                    <Notice tone="warning">
                        Meta now counts this as{" "}
                        {categoryWords(t.category).toLowerCase()}
                        {t.category === "MARKETING"
                            ? ": it goes only to people who said yes to offers, at the offer rate."
                            : "."}
                    </Notice>
                ) : null}
                {canChange ? (
                    <div className="flex flex-wrap gap-2">
                        <Button
                            asChild
                            variant={needsFix(t.status) ? "default" : "outline"}
                        >
                            <IntentLink
                                href={`/messages/templates/new?from=${t.id}`}
                            >
                                Make a copy
                            </IntentLink>
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirm(true)}
                        >
                            Delete
                        </Button>
                    </div>
                ) : null}
            </div>
            <aside
                aria-label="Preview"
                className="flex flex-col gap-3 rounded-xl border bg-card p-4"
            >
                <p data-ph-unmask="" className="text-sm font-semibold">
                    Preview
                </p>
                <TemplatePhone words={previewOfComponents(t.components)} />
            </aside>
            <ConfirmDialog
                open={confirm}
                onOpenChange={setConfirm}
                title="Delete this template?"
                description="It's deleted at Meta too. Meta won't take the same name again for 30 days."
                confirmLabel="Delete template"
                keepLabel="Keep template"
                onConfirm={async () => {
                    const res = await deleteTemplate(t.id, orgId);
                    if (!res.ok) return res;
                    await changed();
                    showSuccess("Template deleted.");
                    router.push("/messages/templates");
                    return true;
                }}
            />
        </div>
    );
}
