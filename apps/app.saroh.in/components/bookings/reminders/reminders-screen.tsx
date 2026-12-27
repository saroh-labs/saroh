"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { SwitchRow } from "@saroh/ui/check-row";
import { RadioCards } from "@saroh/ui/choice-group";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { Input } from "@saroh/ui/input";
import { IntentLink } from "@saroh/ui/intent-link";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { cn } from "@saroh/ui/lib/utils";
import { Notice } from "@saroh/ui/notice";
import { Segmented } from "@saroh/ui/segmented";
import { showError, showUndo } from "@saroh/ui/toast";
import { useState } from "react";

import { ConnectEmailService } from "@/components/emails/emails-header";
import { PageLoading } from "@/components/shared/page/page-loading";
import { ReadOnlyNote } from "@/components/shared/read-only/read-only-note";
import { runAction } from "@/lib/api/run-action";
import { saveReminders } from "@/lib/bookings-reminders/actions";
import type {
    ReminderChange,
    ReminderChannel,
    ReminderSettings,
    ReminderSettingsView,
} from "@/lib/bookings-reminders/queries";
import {
    useReminders,
    useRemindersPut,
} from "@/lib/bookings-reminders/use-reminders";
import { isHiddenByRollout } from "@/lib/modules/rollout";
import { useModulesScreen } from "@/lib/modules/use-modules";
import { useOrgId } from "@/lib/query/org";

import { ReminderPreview } from "./reminder-preview";
import {
    CHANNEL_WORDS,
    FREE_CANCEL_CHOICES,
    HOURS_CHOICES,
    hoursKey,
    savedWords,
} from "./reminder-words";

/**
 * Bookings › Reminders (DEC-312, DEC-314, boards FD-VG3-3 and
 * FD-VG-Choices-Dark): what a business's reminders let members do and what
 * they show, each choice saved as it is made with Undo, and a preview of
 * what a member gets. Our pick is chosen already and tagged Recommended.
 * Owner and Admin change them; anyone else reads them, with the one line
 * why. On/off for each reminder stays in Emails (board FD-VG3-1B).
 */
export function RemindersScreen() {
    const q = useReminders();
    if (q.data) return <RemindersBody view={q.data} />;
    if (q.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your reminder settings")}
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
            rows={8}
            label="Loading your reminder settings"
        />
    );
}

function RemindersBody({ view }: { view: ReminderSettingsView }) {
    const orgId = useOrgId();
    const put = useRemindersPut();
    const [tab, setTab] = useState<"settings" | "preview">("settings");
    const [busy, setBusy] = useState(false);
    const s = view.settings;
    const ro = !view.canChange || busy;
    const messages = useModulesScreen().data?.modules.find(
        (m) => m.key === "MESSAGES",
    );
    // WhatsApp is said only where Messages is offered, or already in use.
    const whatsapp =
        view.whatsapp.connected ||
        (messages !== undefined && !isHiddenByRollout(messages)) ||
        [s.dayBeforeChannel, s.soonChannel, s.endingChannel].includes(
            "WHATSAPP",
        );

    /** Save one change, shown at once; back as it was if it didn't land. */
    async function change(patch: ReminderChange, undoable = true) {
        const before = view;
        const back: ReminderChange = {};
        for (const k of Object.keys(patch) as (keyof ReminderChange)[]) {
            (back as Record<string, unknown>)[k] =
                k === "freeCancelHours"
                    ? (before.freeCancelHours ??
                      before.recommended.freeCancelHours)
                    : before.settings[k];
        }
        put({
            ...before,
            settings: { ...before.settings, ...withoutRule(patch) },
            freeCancelHours: patch.freeCancelHours ?? before.freeCancelHours,
        });
        const res = await runAction(() => saveReminders(patch, orgId), {
            setBusy,
        });
        if (!res?.ok) {
            put(before);
            if (res)
                showError(
                    "Couldn't save. Check your connection and try again.",
                );
            return;
        }
        put(res.data);
        if (undoable) {
            showUndo(savedWords(patch), async () => {
                const undone = await saveReminders(back, orgId);
                if (undone.ok) put(undone.data);
                return undone.ok;
            });
        }
    }

    const settings = (
        <div className="flex min-w-0 flex-col gap-4">
            {!view.canChange ? (
                <ReadOnlyNote
                    why="Only the owner and admins change these, because they change what every member sees."
                    ask="to change one."
                />
            ) : null}

            <Group n={1} title="Move and cancel from a reminder">
                <RadioCards
                    label="How Move and Cancel open"
                    disabled={ro}
                    value={s.links}
                    onChange={(links) => void change({ links })}
                    options={[
                        {
                            value: "LINK",
                            label: (
                                <Picked
                                    recommended={
                                        view.recommended.links === "LINK"
                                    }
                                >
                                    Open straight from the reminder
                                </Picked>
                            ),
                            note: "A link just for that booking. It stops working when the class starts, and nothing changes until they tap a button on the page.",
                        },
                        {
                            value: "CODE",
                            label: "Ask for a sign-in code first",
                            note: "Safer if family members share a phone. One more step, so fewer people free up their place.",
                        },
                    ]}
                />
                <Field
                    label="Free to move or cancel until"
                    hint={`Recommended: ${view.recommended.freeCancelHours} hours`}
                >
                    <Segmented
                        label="Free to move or cancel until"
                        disabled={ro}
                        value={String(view.freeCancelHours ?? "")}
                        onValueChange={(v) =>
                            void change({ freeCancelHours: Number(v) })
                        }
                        options={FREE_CANCEL_CHOICES}
                    />
                    <p
                        data-ph-unmask=""
                        className="text-xs text-muted-foreground"
                    >
                        {view.freeCancelHours === null
                            ? "No free-cancel rule yet: members can move or cancel until the class starts. A rule you pick here also applies to bookings made at the desk."
                            : "before the class starts. This is your free-cancel rule, so it also applies to bookings made at the desk."}
                    </p>
                </Field>
                <Field label="After that">
                    <RadioCards
                        label="After the free-cancel time"
                        disabled={ro}
                        value={s.afterFreeCancel}
                        onChange={(afterFreeCancel) =>
                            void change({ afterFreeCancel })
                        }
                        options={[
                            {
                                value: "FREE_UP",
                                label: (
                                    <Picked recommended>
                                        Offer &quot;Free up my place
                                        anyway&quot;
                                    </Picked>
                                ),
                                note: "The class still counts as used. The next person on the waitlist gets the place.",
                            },
                            {
                                value: "HIDE",
                                label: "Hide Cancel",
                                note: "Members message you instead.",
                            },
                        ]}
                    />
                </Field>
            </Group>

            <Group n={2} title="What a reminder shows">
                <Toggle
                    on={s.showAddress}
                    disabled={ro}
                    onChange={(showAddress) => void change({ showAddress })}
                    recommended
                    label="Address and a map link"
                    note={
                        view.preview.address ??
                        "Add your address in Business details."
                    }
                />
                <Toggle
                    on={s.showCoach}
                    disabled={ro}
                    onChange={(showCoach) => void change({ showCoach })}
                    label="The coach's name"
                    note={
                        view.preview.coach
                            ? `For example, ${view.preview.coach}`
                            : "Who takes the class or session."
                    }
                />
                <Toggle
                    on={s.showOwnLine}
                    disabled={ro}
                    onChange={(showOwnLine) => void change({ showOwnLine })}
                    recommended
                    label="A line you write"
                    note="Same for every class. Keep it short."
                />
                {s.showOwnLine ? (
                    <OwnLine
                        value={s.ownLine ?? ""}
                        disabled={ro}
                        onSave={(ownLine) => void change({ ownLine })}
                    />
                ) : null}
                <Toggle
                    on={s.stopLink}
                    disabled={ro}
                    onChange={(stopLink) => void change({ stopLink })}
                    recommended
                    label={'"Stop reminder emails" link in the footer'}
                    note="Each member can turn reminders off for themselves. Booking emails still go."
                />
            </Group>

            {whatsapp ? (
                <Group n={3} title="How each message goes">
                    <ChannelRow
                        label="Reminder a day before"
                        recommended="Recommended: both"
                        value={s.dayBeforeChannel}
                        disabled={ro}
                        onChange={(dayBeforeChannel) =>
                            void change({ dayBeforeChannel })
                        }
                    />
                    <ChannelRow
                        label="Reminder 2 hours before"
                        recommended="Recommended: both"
                        value={s.soonChannel}
                        disabled={ro}
                        onChange={(soonChannel) => void change({ soonChannel })}
                    />
                    <ChannelRow
                        label="Membership ending"
                        recommended="Recommended: email, it carries the renew button"
                        value={s.endingChannel}
                        disabled={ro}
                        onChange={(endingChannel) =>
                            void change({ endingChannel })
                        }
                    />
                    {!view.whatsapp.connected ? (
                        <Notice
                            tone="info"
                            data-ph-unmask=""
                            align="center"
                            action={
                                <Button asChild size="sm" variant="outline">
                                    {messages?.lifecycle === "ENABLED" ? (
                                        <IntentLink href="/messages/channels/whatsapp">
                                            Connect WhatsApp
                                        </IntentLink>
                                    ) : (
                                        <IntentLink href="/settings/modules">
                                            Turn on Messages
                                        </IntentLink>
                                    )}
                                </Button>
                            }
                        >
                            WhatsApp copies wait for WhatsApp to be connected.
                            {view.email.connected
                                ? " Emails go either way."
                                : null}
                        </Notice>
                    ) : null}
                </Group>
            ) : null}

            <Group n={whatsapp ? 4 : 3} title="Sending hours">
                <Field
                    label="Reminders go only between"
                    hint="Recommended: 7 am to 9 pm"
                >
                    <Segmented
                        label="Reminders go only between"
                        disabled={ro}
                        value={hoursKey(s)}
                        onValueChange={(v) => {
                            const h = HOURS_CHOICES.find((x) => x.value === v);
                            if (h) {
                                void change({
                                    fromHour: h.fromHour,
                                    untilHour: h.untilHour,
                                });
                            }
                        }}
                        options={HOURS_CHOICES}
                    />
                    <p
                        data-ph-unmask=""
                        className="text-xs text-muted-foreground"
                    >
                        An early class (before 9 am) gets its day-before
                        reminder by the end of the evening before.
                    </p>
                </Field>
            </Group>
        </div>
    );

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <Status view={view} />
            {view.hasServices && !view.email.connected ? (
                <Notice
                    tone="warning"
                    data-ph-unmask=""
                    align="center"
                    action={view.canChange ? <ConnectEmailService /> : null}
                >
                    Reminder emails reach your customers once you connect an
                    email service.
                </Notice>
            ) : null}
            {!view.hasServices ? (
                <EmptyState
                    data-ph-unmask=""
                    size="inline"
                    title="Reminders start with your first class"
                    description="They are ready. Once you add a class or a bookable service, members get a reminder before each one."
                    action={
                        <Button asChild variant="outline">
                            <IntentLink href="/services/new">
                                Add a class
                            </IntentLink>
                        </Button>
                    }
                />
            ) : null}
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
            <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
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
                        <ReminderPreview view={view} whatsapp={whatsapp} />
                    </div>
                </div>
            </div>
        </div>
    );
}

/** The free-cancel rule is BookingRules', the rest the reminder settings'. */
function withoutRule(patch: ReminderChange): Partial<ReminderSettings> {
    const { freeCancelHours: _rule, ...rest } = patch;
    return rest;
}

/** Each reminder's switch and the last 30 days, said once at the top. */
function Status({ view }: { view: ReminderSettingsView }) {
    const on = (b: boolean) => (b ? "on" : "off");
    // The switches live in Emails; while that module is off, /emails is a
    // 404, so send them to turn it on. Where it isn't offered, or that
    // isn't known, the same switches are in Settings, under "Emails to your
    // customers".
    const emails = useModulesScreen().data?.modules.find(
        (m) => m.key === "EMAILS",
    );
    const link =
        emails?.lifecycle === "ENABLED"
            ? { href: "/emails", words: "Turn on or off in Emails" }
            : !emails || isHiddenByRollout(emails)
              ? {
                    href: "/settings/integrations",
                    words: "Turn on or off in Settings",
                }
              : {
                    href: "/settings/modules",
                    words: "Turn on Emails to change them",
                };
    return (
        <p data-ph-unmask="" className="text-sm text-muted-foreground">
            Reminder a day before: {on(view.reminders.dayBefore)} · 2 hours
            before: {on(view.reminders.soon)}
            {" · "}
            <IntentLink href={link.href} className="underline">
                {link.words}
            </IntentLink>
            {view.stats.sent > 0 ? (
                <>
                    <br />
                    Last 30 days: {view.stats.sent} sent, {view.stats.moved}{" "}
                    moved, {view.stats.cancelledInTime} cancelled in time.
                </>
            ) : null}
        </p>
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
    const id = `reminders-group-${n}`;
    return (
        <section
            aria-labelledby={id}
            className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4"
        >
            <h2 id={id} data-ph-unmask="" className="text-sm font-semibold">
                {title}
            </h2>
            {children}
        </section>
    );
}

function Field({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5" data-ph-unmask="">
            <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium">
                {label}
                {hint ? (
                    <span className="text-xs font-normal text-muted-foreground">
                        {hint}
                    </span>
                ) : null}
            </p>
            {children}
        </div>
    );
}

function Picked({
    recommended,
    children,
}: {
    recommended: boolean;
    children: React.ReactNode;
}) {
    return (
        <span className="flex flex-wrap items-center gap-2">
            {children}
            {recommended ? (
                <Badge variant="neutral" size="sm">
                    Recommended
                </Badge>
            ) : null}
        </span>
    );
}

function Toggle({
    on,
    disabled,
    onChange,
    label,
    note,
    recommended = false,
}: {
    on: boolean;
    disabled: boolean;
    onChange: (on: boolean) => void;
    label: string;
    note: string;
    recommended?: boolean;
}) {
    return (
        <SwitchRow
            checked={on}
            disabled={disabled}
            onChange={onChange}
            size="default"
            className="justify-between"
        >
            <span className="min-w-0 flex-1" data-ph-unmask="">
                <Picked recommended={recommended}>
                    <span className="font-medium">{label}</span>
                </Picked>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                    {note}
                </span>
            </span>
        </SwitchRow>
    );
}

function ChannelRow({
    label,
    recommended,
    value,
    disabled,
    onChange,
}: {
    label: string;
    recommended: string;
    value: ReminderChannel;
    disabled: boolean;
    onChange: (v: ReminderChannel) => void;
}) {
    return (
        <Field label={label} hint={recommended}>
            <Segmented
                label={label}
                disabled={disabled}
                value={value}
                onValueChange={onChange}
                options={(["EMAIL", "WHATSAPP", "BOTH"] as const).map((v) => ({
                    value: v,
                    label: CHANNEL_WORDS[v],
                }))}
            />
        </Field>
    );
}

/** "A line you write": saved when the field is left, not on each key. */
function OwnLine({
    value,
    disabled,
    onSave,
}: {
    value: string;
    disabled: boolean;
    onSave: (line: string | null) => void;
}) {
    const [draft, setDraft] = useState(value);
    return (
        <Input
            aria-label="A line you write"
            data-ph-mask=""
            maxLength={160}
            disabled={disabled}
            placeholder="Bring a towel, water and a lock for your locker."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
                const next = draft.trim();
                if (next !== value.trim()) onSave(next === "" ? null : next);
            }}
        />
    );
}
