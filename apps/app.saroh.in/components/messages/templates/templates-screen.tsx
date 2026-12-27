"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { ChipGroup } from "@saroh/ui/choice-group";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { ListCard, ListRow } from "@saroh/ui/list-card";
import { showError, showSuccess } from "@saroh/ui/toast";
import { Plus, RefreshCw } from "lucide-react";
import { useState } from "react";

import { PageLoading } from "@/components/shared/page/page-loading";
import { runAction } from "@/lib/api/run-action";
import { syncTemplates } from "@/lib/messages/template-actions";
import { useOrgId } from "@/lib/query/org";
import {
    categoryWords,
    humanName,
    languageLabel,
    needsFix,
    previewOfComponents,
    statusWords,
} from "@/lib/whatsapp-templates/form";
import type {
    TemplateList,
    TemplateRow,
} from "@/lib/whatsapp-templates/queries";
import {
    useTemplateList,
    useTemplatesChanged,
} from "@/lib/whatsapp-templates/use-templates";

import { LibrarySheet } from "./library-sheet";

type Filter = "all" | "approved" | "review" | "fix";

const inFilter = (t: TemplateRow, f: Filter) =>
    f === "all" ||
    (f === "approved" && t.status === "APPROVED") ||
    (f === "review" && statusWords(t.status).label === "In review") ||
    (f === "fix" && needsFix(t.status));

/**
 * Messages › Templates (WA3, DEC-306): every template the business's
 * WhatsApp holds, with Meta's decision, kept in step with Meta (Sync now,
 * and webhooks). Without a connected number it says to connect first.
 */
export function TemplatesScreen() {
    const list = useTemplateList();
    if (list.data) return <TemplatesView list={list.data} />;
    if (list.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your templates")}
                onRetry={() => void list.refetch()}
                retrying={list.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="rows"
            width="full"
            bare
            rows={6}
            label="Loading your templates"
        />
    );
}

/** No WhatsApp number yet: the one way on. */
export function ConnectWhatsAppFirst({
    description = "Templates belong to your WhatsApp number. Connect it, then make templates here or bring in the ones you have.",
}: {
    description?: string;
}) {
    return (
        <EmptyState
            data-ph-unmask=""
            size="panel"
            title="Connect WhatsApp first"
            description={description}
            action={
                <Button asChild>
                    <IntentLink href="/messages/channels/whatsapp">
                        Connect WhatsApp
                    </IntentLink>
                </Button>
            }
        />
    );
}

function TemplatesView({ list }: { list: TemplateList }) {
    const [filter, setFilter] = useState<Filter>("all");
    const [syncing, setSyncing] = useState(false);
    const [library, setLibrary] = useState(false);
    const orgId = useOrgId();
    const changed = useTemplatesChanged();

    if (!list.channel) return <ConnectWhatsAppFirst />;

    const count = (f: Filter) =>
        list.templates.filter((t) => inFilter(t, f)).length;
    const shown = list.templates.filter((t) => inFilter(t, filter));

    async function sync() {
        const res = await runAction(() => syncTemplates(orgId), {
            setBusy: setSyncing,
        });
        if (!res) return;
        if (!res.ok) return showError(res.error);
        await changed();
        showSuccess(
            res.data.synced === 1
                ? "1 template read from Meta."
                : `${res.data.synced} templates read from Meta.`,
        );
    }

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <p
                data-ph-unmask=""
                className="max-w-prose text-sm text-muted-foreground"
            >
                Messages Meta has approved, for starting a chat or sending to
                many. Templates made in Meta&apos;s own tools appear here after
                a sync.
            </p>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
                <ChipGroup<Filter>
                    label="Show"
                    value={filter}
                    onChange={setFilter}
                    choices={[
                        { value: "all", label: `All ${count("all")}` },
                        {
                            value: "approved",
                            label: `Approved ${count("approved")}`,
                        },
                        {
                            value: "review",
                            label: `In review ${count("review")}`,
                        },
                        { value: "fix", label: `Needs a fix ${count("fix")}` },
                    ]}
                />
                <span className="flex-1" />
                {list.canChange ? (
                    <div className="flex flex-wrap gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            busy={syncing}
                            busyLabel="Syncing…"
                            onClick={() => void sync()}
                        >
                            <RefreshCw aria-hidden />
                            Sync now
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setLibrary(true)}
                        >
                            Ready-made by Meta
                        </Button>
                        <Button asChild>
                            <IntentLink href="/messages/templates/new">
                                <Plus aria-hidden />
                                New template
                            </IntentLink>
                        </Button>
                    </div>
                ) : null}
            </div>

            {list.templates.length === 0 ? (
                <EmptyState
                    data-ph-unmask=""
                    size="inline"
                    title="No templates yet"
                    description="Make one, use one of Meta's ready-made ones, or press Sync now to bring in those you made in Meta's tools."
                />
            ) : shown.length === 0 ? (
                <EmptyState
                    size="inline"
                    kind="no-results"
                    things="templates"
                    cause="filters"
                    onClear={() => setFilter("all")}
                />
            ) : (
                <ListCard main="Template" middle="Language" end="Meta">
                    {shown.map((t) => (
                        <li key={t.id} className="border-t first:border-t-0">
                            <IntentLink
                                href={`/messages/templates/${t.id}`}
                                className="block hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                <TemplateListRow t={t} />
                            </IntentLink>
                        </li>
                    ))}
                </ListCard>
            )}

            {list.canChange ? (
                <LibrarySheet
                    open={library}
                    onClose={() => setLibrary(false)}
                />
            ) : null}
        </div>
    );
}

function TemplateListRow({ t }: { t: TemplateRow }) {
    const status = statusWords(t.status);
    const body = previewOfComponents(t.components).body;
    const moved = t.previousCategory && t.previousCategory !== t.category;
    return (
        <ListRow
            title={humanName(t.name)}
            tag={
                <Badge variant="tag" size="sm">
                    {categoryWords(t.category)}
                </Badge>
            }
            sub={
                <>
                    <span className="line-clamp-1">{body}</span>
                    {moved ? (
                        <span className="block text-warning-subtle-foreground">
                            Meta now counts this as{" "}
                            {categoryWords(t.category).toLowerCase()}.
                        </span>
                    ) : null}
                    <span className="sm:hidden">
                        {languageLabel(t.language)}
                    </span>
                </>
            }
            middle={languageLabel(t.language)}
            end={
                <Badge variant={status.tone} size="sm" dot>
                    {status.label}
                </Badge>
            }
        />
    );
}
