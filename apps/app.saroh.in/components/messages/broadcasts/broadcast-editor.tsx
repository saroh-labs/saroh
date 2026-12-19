"use client";

import { Button } from "@saroh/ui/button";
import { Card } from "@saroh/ui/card";
import { RadioCards } from "@saroh/ui/choice-group";
import { FailedState } from "@saroh/ui/data-state";
import { DatePicker } from "@saroh/ui/date-picker";
import { Field } from "@saroh/ui/field";
import { Input } from "@saroh/ui/input";
import { IntentLink } from "@saroh/ui/intent-link";
import { absentText } from "@saroh/ui/lib/absent";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Notice } from "@saroh/ui/notice";
import { Segmented } from "@saroh/ui/segmented";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@saroh/ui/select";
import { TimeSelect } from "@saroh/ui/time-select";
import { showError, showSuccess } from "@saroh/ui/toast";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";

import { TemplatePhone } from "@/components/messages/templates/template-phone";
import { ConnectWhatsAppFirst } from "@/components/messages/templates/templates-screen";
import { PageLoading } from "@/components/shared/page/page-loading";
import { runAction } from "@/lib/api/run-action";
import { formatNumber } from "@/lib/format/money";
import type {
    AudienceKind,
    BlankValue,
    BroadcastDetail,
    BroadcastsView,
    EstimateView,
} from "@/lib/messages-broadcasts/queries";
import {
    useBroadcasts,
    useBroadcastsChanged,
    useEstimate,
} from "@/lib/messages-broadcasts/use-broadcasts";
import { dateTime, money } from "@/lib/messages-broadcasts/words";
import {
    saveBroadcast,
    sendBroadcast,
    sendBroadcastTest,
} from "@/lib/messages/broadcast-actions";
import { useOrgId } from "@/lib/query/org";
import {
    categoryWords,
    draftFromRow,
    humanName,
    languageLabel,
    previewOfDraft,
} from "@/lib/whatsapp-templates/form";
import type { TemplateRow } from "@/lib/whatsapp-templates/queries";

/** "body.1" → "1": the blank as the template writes it. */
const blankName = (slot: string) => slot.slice(slot.indexOf(".") + 1);
const FIRST_NAME = "__first_name";

type When = "now" | "later";

/** Tomorrow at ten, the design's suggestion for "Later". */
function tomorrowAtTen(): { day: Date; time: string } {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return { day: d, time: "10:00" };
}

/**
 * Messages › Broadcasts › New broadcast (WA4, U6): one page, three steps —
 * who gets it (a list of customers, and exactly who is skipped and why),
 * what it says (an approved template, its blanks filled), when — and a
 * review with the message as received, Meta's charge and today's limit.
 * Also a draft's editor.
 */
export function BroadcastEditor({ draft }: { draft?: BroadcastDetail }) {
    const list = useBroadcasts();
    if (list.data) {
        if (!list.data.channel)
            return (
                <ConnectWhatsAppFirst description="Broadcasts go from your WhatsApp number. Connect it, get a template approved, then send it to the customers who said yes." />
            );
        return <Editor view={list.data} draft={draft} />;
    }
    if (list.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your lists and templates")}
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
            label="Loading your lists and templates"
        />
    );
}

function Editor({
    view,
    draft,
}: {
    view: BroadcastsView;
    draft?: BroadcastDetail;
}) {
    const orgId = useOrgId();
    const router = useRouter();
    const changed = useBroadcastsChanged();
    const [audience, setAudience] = useState<AudienceKind>(
        draft?.audience.kind ?? "ALL",
    );
    const [templateId, setTemplateId] = useState<string | null>(
        draft?.template.id ?? view.templates.at(0)?.id ?? null,
    );
    const [name, setName] = useState(draft?.name ?? "");
    const [blanks, setBlanks] = useState<Partial<Record<string, BlankValue>>>(
        draft?.variables ?? {},
    );
    const [when, setWhen] = useState<When>("now");
    const [later, setLater] = useState(tomorrowAtTen);
    const [busy, setBusy] = useState<"save" | "send" | "test" | null>(null);
    const [error, setError] = useState<string | null>(null);

    const template = view.templates.find((t) => t.id === templateId);
    const estimate = useEstimate(audience, templateId);

    const words = useMemo(() => {
        if (!template) return null;
        const d = draftFromRow({
            components: template.components,
        } as TemplateRow);
        for (const s of template.slots) {
            const v = blanks[s];
            d.examples[blankName(s)] =
                v && "field" in v ? "Meera" : (v?.text ?? "");
        }
        return previewOfDraft(d);
    }, [template, blanks]);

    const at = (): string | null => {
        if (when === "now") return null;
        const [h, m] = later.time.split(":").map(Number);
        const d = new Date(later.day);
        d.setHours(h, m, 0, 0);
        return d.toISOString();
    };

    /** The draft as saved; null (and the error shown) when it isn't ready. */
    function ready(full: boolean) {
        if (!templateId) {
            setError("Choose a template.");
            return null;
        }
        if (full && template) {
            const empty = template.slots.find((s) => {
                const v = blanks[s];
                return !v || ("text" in v && !v.text.trim());
            });
            if (empty) {
                setError(`Fill in {{${blankName(empty)}}} of the message.`);
                return null;
            }
        }
        setError(null);
        return {
            name: name.trim(),
            templateId,
            audience,
            variables: blanks,
        };
    }

    /** Saves the draft, then sends it to the member's own WhatsApp only. */
    async function test() {
        const input = ready(true);
        if (!input) return;
        const busyTest = (b: boolean) => setBusy(b ? "test" : null);
        const saved = await runAction(
            () => saveBroadcast(draft?.id ?? null, input, orgId),
            { setBusy: busyTest },
        );
        if (!saved) return;
        if (!saved.ok) return showError(saved.error);
        const sent = await runAction(
            () => sendBroadcastTest(saved.data.id, orgId),
            { setBusy: busyTest },
        );
        await changed();
        // A new draft now has its page: later saves change it, not add one.
        if (!draft) router.replace(`/messages/broadcasts/${saved.data.id}`);
        if (!sent) return;
        if (!sent.ok) return showError(sent.error);
        showSuccess("Test sent to your WhatsApp. It isn't counted.");
    }

    async function save(andSend: boolean) {
        const input = ready(andSend);
        if (!input) return;
        const saved = await runAction(
            () => saveBroadcast(draft?.id ?? null, input, orgId),
            { setBusy: (b) => setBusy(b ? (andSend ? "send" : "save") : null) },
        );
        if (!saved) return;
        if (!saved.ok) return showError(saved.error);
        if (andSend) {
            const sent = await runAction(
                () => sendBroadcast(saved.data.id, at(), orgId),
                { setBusy: (b) => setBusy(b ? "send" : null) },
            );
            if (!sent) return;
            if (!sent.ok) {
                await changed();
                router.replace(`/messages/broadcasts/${saved.data.id}`);
                return showError(sent.error);
            }
            showSuccess(when === "now" ? "Sending now." : "Scheduled.");
        } else {
            showSuccess("Draft saved.");
        }
        await changed();
        router.push(`/messages/broadcasts/${saved.data.id}`);
    }

    if (view.templates.length === 0) {
        return (
            <Notice
                tone="info"
                title="No approved offer template yet"
                action={
                    <Button asChild variant="outline">
                        <IntentLink href="/messages/templates/new">
                            New template
                        </IntentLink>
                    </Button>
                }
            >
                A broadcast sends a template Meta has approved as an offer or an
                update. Make one, and it shows here once Meta says yes.
            </Notice>
        );
    }

    return (
        <div className="grid min-w-0 gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-4">
                <Step n={1} title="Who gets it">
                    <RadioCards<AudienceKind>
                        label="Who gets it"
                        value={audience}
                        onChange={setAudience}
                        options={view.audiences.map((a) => ({
                            value: a.kind,
                            label: a.label,
                            aside: (
                                <span className="tabular-nums text-muted-foreground">
                                    {a.count}
                                </span>
                            ),
                        }))}
                    />
                    {estimate.data ? <Reach e={estimate.data} /> : null}
                    <p
                        data-ph-unmask=""
                        className="text-xs text-muted-foreground"
                    >
                        Offers only go to people who said yes on WhatsApp, on
                        your website, at checkout or at the desk.
                    </p>
                </Step>

                <Step n={2} title="What it says">
                    <Field label="Template" holdsData htmlFor="bc-template">
                        <Select
                            value={templateId ?? ""}
                            onValueChange={(id) => {
                                setTemplateId(id);
                                setBlanks({});
                            }}
                        >
                            <SelectTrigger id="bc-template">
                                <SelectValue placeholder="Choose a template" />
                            </SelectTrigger>
                            <SelectContent>
                                {view.templates.map((t) => (
                                    <SelectItem key={t.id} value={t.id}>
                                        {humanName(t.name)} ·{" "}
                                        {categoryWords(t.category)} ·{" "}
                                        {languageLabel(t.language)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Field>
                    {template?.slots.map((s) => {
                        const v = blanks[s];
                        const isName = Boolean(v && "field" in v);
                        return (
                            <div
                                key={s}
                                className="grid gap-2 sm:grid-cols-[180px_minmax(0,1fr)]"
                            >
                                <Field
                                    label={`{{${blankName(s)}}}${s.startsWith("header.") ? " in the heading" : ""}`}
                                    holdsData
                                    htmlFor={`bc-kind-${s}`}
                                >
                                    <Select
                                        value={isName ? FIRST_NAME : "text"}
                                        onValueChange={(k) =>
                                            setBlanks((b) => ({
                                                ...b,
                                                [s]:
                                                    k === FIRST_NAME
                                                        ? {
                                                              field: "first_name",
                                                          }
                                                        : { text: "" },
                                            }))
                                        }
                                    >
                                        <SelectTrigger id={`bc-kind-${s}`}>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={FIRST_NAME}>
                                                Each customer&apos;s first name
                                            </SelectItem>
                                            <SelectItem value="text">
                                                Words for everyone
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </Field>
                                {isName ? null : (
                                    <Field
                                        label="Words"
                                        holdsData
                                        htmlFor={`bc-text-${s}`}
                                    >
                                        <Input
                                            id={`bc-text-${s}`}
                                            value={
                                                v && "text" in v ? v.text : ""
                                            }
                                            maxLength={200}
                                            onChange={(e) =>
                                                setBlanks((b) => ({
                                                    ...b,
                                                    [s]: {
                                                        text: e.target.value,
                                                    },
                                                }))
                                            }
                                        />
                                    </Field>
                                )}
                            </div>
                        );
                    })}
                    <Field
                        label="Name, for your list"
                        holdsData
                        htmlFor="bc-name"
                    >
                        <Input
                            id="bc-name"
                            value={name}
                            maxLength={80}
                            placeholder={
                                template ? humanName(template.name) : ""
                            }
                            onChange={(e) => setName(e.target.value)}
                        />
                    </Field>
                    <p
                        data-ph-unmask=""
                        className="text-xs text-muted-foreground"
                    >
                        Replies come into Messages, labelled with this
                        broadcast.
                    </p>
                </Step>

                <Step n={3} title="When">
                    <Segmented<When>
                        label="When"
                        value={when}
                        onValueChange={setWhen}
                        options={[
                            { value: "now", label: "Now" },
                            { value: "later", label: "Later" },
                        ]}
                    />
                    {when === "later" ? (
                        <div className="flex flex-wrap gap-2">
                            <DatePicker
                                aria-label="Day"
                                value={later.day}
                                onValueChange={(d) =>
                                    d && setLater((l) => ({ ...l, day: d }))
                                }
                                disabledDays={{ before: new Date() }}
                            />
                            <TimeSelect
                                aria-label="Time"
                                value={later.time}
                                onValueChange={(t) =>
                                    setLater((l) => ({ ...l, time: t }))
                                }
                            />
                        </div>
                    ) : null}
                </Step>
            </div>

            <Card className="flex h-fit flex-col gap-4 rounded-[11px] p-4 min-[1100px]:sticky min-[1100px]:top-[77px]">
                <p data-ph-unmask="" className="label">
                    Review
                </p>
                {words ? <TemplatePhone words={words} /> : null}
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                    <dt data-ph-unmask="" className="text-muted-foreground">
                        Goes to
                    </dt>
                    <dd className="text-right tabular-nums">
                        {estimate.data
                            ? `${estimate.data.audience.count} people`
                            : absentText()}
                    </dd>
                    <dt data-ph-unmask="" className="text-muted-foreground">
                        Sends
                    </dt>
                    <dd className="text-right">
                        {when === "now" ? "Now" : dateTime(at() ?? "")}
                    </dd>
                </dl>
                {estimate.data ? <Cost e={estimate.data} /> : null}
                {estimate.data ? <Limit e={estimate.data} /> : null}
                {error ? (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                ) : null}
                {view.canChange ? (
                    <div className="flex flex-wrap justify-end gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            busy={busy === "test"}
                            busyLabel="Sending test…"
                            disabled={busy !== null || !template}
                            onClick={() => void test()}
                        >
                            Send me a test
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            busy={busy === "save"}
                            busyLabel="Saving…"
                            disabled={busy !== null}
                            onClick={() => void save(false)}
                        >
                            Save draft
                        </Button>
                        <Button
                            type="button"
                            busy={busy === "send"}
                            busyLabel="Sending…"
                            disabled={
                                busy !== null || !estimate.data?.audience.count
                            }
                            onClick={() => void save(true)}
                        >
                            {when === "now" ? "Send now" : "Schedule"}
                        </Button>
                    </div>
                ) : null}
            </Card>
        </div>
    );
}

function Step({
    n,
    title,
    children,
}: {
    n: number;
    title: string;
    children: ReactNode;
}) {
    return (
        <Card className="flex flex-col gap-3 rounded-[11px] p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
                <span
                    aria-hidden
                    className="grid size-6 place-items-center rounded-full bg-muted text-xs tabular-nums"
                >
                    {n}
                </span>
                {title}
            </h2>
            {children}
        </Card>
    );
}

function Reach({ e }: { e: EstimateView }) {
    const rows: [number, string][] = [
        [e.audience.count, "get it: said yes to offers on WhatsApp"],
        [
            e.skipped.noConsent + e.skipped.stopped,
            "skipped: never said yes, or said stop",
        ],
        [e.skipped.noPhone, "skipped: no WhatsApp number"],
    ];
    return (
        <ul className="flex flex-col gap-1 text-sm" data-ph-mask="">
            {rows.map(([n, words], i) => (
                <li key={i} className="flex gap-2">
                    <span className="w-10 text-right font-semibold tabular-nums">
                        {n}
                    </span>
                    <span className="text-muted-foreground">{words}</span>
                </li>
            ))}
        </ul>
    );
}

function Cost({ e }: { e: EstimateView }) {
    const { currency, lines, tax, total, sarohCharge } = e.estimate;
    return (
        <div className="flex flex-col gap-2 border-t pt-3">
            <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm tabular-nums">
                {lines.map((l) => (
                    <div key={l.market} className="contents">
                        <dt className="text-muted-foreground">
                            {l.count} to {l.name} ×{" "}
                            {money(l.rate, currency, true) ?? absentText()}
                        </dt>
                        <dd className="text-right">
                            {money(l.amount, currency) ?? absentText()}
                        </dd>
                    </div>
                ))}
                <dt className="text-muted-foreground">{tax.label}</dt>
                <dd className="text-right">
                    {tax.amount === null
                        ? "billed by Meta"
                        : money(tax.amount, currency)}
                </dd>
                <dt data-ph-unmask="" className="font-semibold">
                    Meta charges about
                </dt>
                <dd className="text-right font-semibold">
                    {money(total, currency) ?? absentText()}
                </dd>
                <dt data-ph-unmask="" className="text-muted-foreground">
                    Saroh&apos;s charge
                </dt>
                <dd className="text-right">
                    {money(sarohCharge, currency) ?? absentText()}
                </dd>
            </dl>
            <p data-ph-unmask="" className="text-xs text-muted-foreground">
                {total === null
                    ? "Meta's rate for some of these countries isn't known yet, so there's no total. "
                    : `Estimate from Meta's published rates, in ${currency ?? "your account's currency"} (your WhatsApp account's currency). `}
                Meta bills only delivered messages. The actual comes from Meta
                after sending. People who get too many offers that week may be
                skipped by WhatsApp. Saroh adds nothing.
            </p>
        </div>
    );
}

function Limit({ e }: { e: EstimateView }) {
    const { perDay, leftToday } = e.limit;
    if (perDay === null || leftToday === null) return null;
    const fits = e.audience.count <= leftToday;
    return (
        <Notice tone={fits ? "info" : "warning"}>
            You can message {leftToday} new people today ({formatNumber(perDay)}{" "}
            a day).{" "}
            {fits
                ? "This fits."
                : "The rest go over the next days, as your limit allows."}
        </Notice>
    );
}
