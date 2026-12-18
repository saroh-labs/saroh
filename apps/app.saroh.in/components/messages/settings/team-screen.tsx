"use client";

import { Button } from "@saroh/ui/button";
import { FailedState } from "@saroh/ui/data-state";
import { Field } from "@saroh/ui/field";
import { Label } from "@saroh/ui/label";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import type { Option } from "@saroh/ui/option-select";
import { OptionSelect } from "@saroh/ui/option-select";
import { Switch } from "@saroh/ui/switch";
import { Textarea } from "@saroh/ui/textarea";
import { showError, showSuccess } from "@saroh/ui/toast";
import { lostChanges, useLeaveGuard } from "@saroh/ui/use-leave-guard";
import { useState } from "react";

import { PageLoading } from "@/components/shared/page/page-loading";
import { runAction } from "@/lib/api/run-action";
import type {
    AssignMode,
    MessagesSettings,
} from "@/lib/messages-settings/queries";
import { saveMessagesSettings } from "@/lib/messages/settings-actions";
import {
    useMessagesSettings,
    useMessagesSettingsSaved,
} from "@/lib/messages/use-messages-settings";
import { useOrgId } from "@/lib/query/org";

import { SettingsHead } from "./settings-head";

const ASSIGN: readonly Option<AssignMode>[] = [
    {
        value: "NONE",
        label: "Nobody: anyone can pick it up",
        hint: "New chats wait in the inbox for whoever answers first.",
    },
    {
        value: "ROTATION",
        label: "Each person in turn",
        hint: "New chats go round the people who can answer messages.",
    },
    {
        value: "STICKY",
        label: "In turn, and keep a customer with the same person",
        hint: "If Meera wrote to Akash last week, her new chat goes to Akash.",
    },
];

/** "Off" or minutes, as the select holds it. */
const ALERT: readonly Option<string>[] = [
    { value: "off", label: "Don't tell anyone" },
    ...[5, 10, 15, 30, 60].map((m) => ({
        value: String(m),
        label: m === 60 ? "1 hour" : `${m} minutes`,
    })),
];

const AWAY_MAX = 1000;

interface Draft {
    assignMode: AssignMode;
    alert: string;
    awayOn: boolean;
    awayMessage: string;
    /** User ids left out of new chats. */
    notInRotation: string[];
}

const draftOf = (s: MessagesSettings): Draft => ({
    assignMode: s.assignMode,
    alert: s.alertAfterMinutes === null ? "off" : String(s.alertAfterMinutes),
    awayOn: s.awayOn,
    awayMessage: s.awayMessage ?? "",
    notInRotation: s.people.filter((p) => !p.inRotation).map((p) => p.userId),
});

/**
 * Messages › Team and alerts (DEC-306, WA16): who a new chat goes to, when
 * the team hears about one nobody answered, and the away message for when
 * the business is closed. Kept here; acting on them comes with the inbox.
 */
export function TeamScreen() {
    const settings = useMessagesSettings();
    if (settings.data) {
        return (
            <TeamForm
                key={JSON.stringify(settings.data)}
                settings={settings.data}
            />
        );
    }
    if (settings.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your team settings")}
                onRetry={() => void settings.refetch()}
                retrying={settings.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="form"
            width="full"
            bare
            rows={3}
            label="Loading your team settings"
        />
    );
}

function TeamForm({ settings }: { settings: MessagesSettings }) {
    const orgId = useOrgId();
    const saved = useMessagesSettingsSaved();
    const loaded = draftOf(settings);
    const [draft, setDraft] = useState(loaded);
    const [wrong, setWrong] = useState(false);
    const [saving, setSaving] = useState(false);
    const canChange = settings.canChange;
    const dirty = JSON.stringify(draft) !== JSON.stringify(loaded);
    const guard = useLeaveGuard({
        dirty,
        lost: lostChanges("your team settings"),
    });
    const set = (change: Partial<Draft>) =>
        setDraft((d) => ({ ...d, ...change }));

    const save = async () => {
        const awayMessage = draft.awayMessage.trim();
        if (draft.awayOn && !awayMessage) {
            setWrong(true);
            return;
        }
        setSaving(true);
        const res = await runAction(() =>
            saveMessagesSettings(
                {
                    assignMode: draft.assignMode,
                    alertAfterMinutes:
                        draft.alert === "off" ? null : Number(draft.alert),
                    awayOn: draft.awayOn,
                    awayMessage: awayMessage || null,
                    notInRotation: draft.notInRotation,
                },
                orgId,
            ),
        );
        setSaving(false);
        if (!res) return;
        if (!res.ok) {
            showError(res.error, "Nothing has changed.");
            return;
        }
        guard.release();
        showSuccess("Saved.");
        await saved();
    };

    return (
        <form
            className="flex max-w-xl flex-col gap-4"
            onSubmit={(e) => {
                e.preventDefault();
                void save();
            }}
        >
            <SettingsHead
                title="Team and alerts"
                description="Who gets a new chat, and when the team hears about one nobody has answered."
            />
            {!canChange ? (
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    Only someone who manages messages can change these.
                </p>
            ) : null}
            <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
                <h3 data-ph-unmask="" className="text-[15px] font-semibold">
                    New chats
                </h3>
                <Field label="Give each new chat to">
                    {(control) => (
                        <OptionSelect
                            id={control.id}
                            value={draft.assignMode}
                            onValueChange={(assignMode) => set({ assignMode })}
                            options={ASSIGN}
                            disabled={!canChange || saving}
                        />
                    )}
                </Field>
                {draft.assignMode !== "NONE" && settings.people.length > 0 ? (
                    <fieldset className="flex flex-col gap-2">
                        <legend
                            data-ph-unmask=""
                            className="mb-1 text-sm font-medium"
                        >
                            Who gets new chats
                        </legend>
                        <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
                            {settings.people.map((p) => {
                                const on = !draft.notInRotation.includes(
                                    p.userId,
                                );
                                const id = `rotation-${p.userId}`;
                                return (
                                    <li
                                        key={p.userId}
                                        className="flex min-h-11 items-center justify-between gap-3 px-3 py-2"
                                    >
                                        <Label
                                            data-ph-mask=""
                                            htmlFor={id}
                                            className="min-w-0 truncate font-normal"
                                        >
                                            {p.name}
                                        </Label>
                                        <Switch
                                            id={id}
                                            checked={on}
                                            disabled={!canChange || saving}
                                            onCheckedChange={(next) =>
                                                set({
                                                    notInRotation: next
                                                        ? draft.notInRotation.filter(
                                                              (u) =>
                                                                  u !==
                                                                  p.userId,
                                                          )
                                                        : [
                                                              ...draft.notInRotation,
                                                              p.userId,
                                                          ],
                                                })
                                            }
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    </fieldset>
                ) : null}
                <Field
                    label="If nobody answers in"
                    hint="Tell whoever has the chat, or everyone who reads messages when nobody does. Outside opening hours, when you open."
                >
                    {(control) => (
                        <OptionSelect
                            id={control.id}
                            value={draft.alert}
                            onValueChange={(alert) => set({ alert })}
                            options={ALERT}
                            disabled={!canChange || saving}
                        />
                    )}
                </Field>
            </section>
            <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h3
                            id="away-title"
                            data-ph-unmask=""
                            className="text-[15px] font-semibold"
                        >
                            When you're closed
                        </h3>
                        <p
                            data-ph-unmask=""
                            className="text-sm text-muted-foreground"
                        >
                            Send an away message, once per chat, outside your
                            opening hours.
                        </p>
                    </div>
                    <Switch
                        aria-labelledby="away-title"
                        checked={draft.awayOn}
                        disabled={!canChange || saving}
                        onCheckedChange={(awayOn) => {
                            setWrong(false);
                            set({ awayOn });
                        }}
                    />
                </div>
                <Field
                    label="Away message"
                    holdsData
                    error={
                        wrong
                            ? "Write the away message, or turn it off."
                            : undefined
                    }
                >
                    {(control) => (
                        <Textarea
                            {...control}
                            rows={3}
                            maxLength={AWAY_MAX}
                            value={draft.awayMessage}
                            disabled={!canChange || saving}
                            placeholder="Thanks for writing. We're closed now and will reply when we open."
                            onChange={(e) => {
                                setWrong(false);
                                set({ awayMessage: e.target.value });
                            }}
                        />
                    )}
                </Field>
            </section>
            {canChange ? (
                <div className="flex gap-2">
                    <Button
                        type="submit"
                        disabled={!dirty || saving}
                        aria-busy={saving || undefined}
                    >
                        {saving ? "Saving…" : "Save"}
                    </Button>
                    {dirty ? (
                        <Button
                            type="button"
                            variant="outline"
                            disabled={saving}
                            onClick={() => setDraft(loaded)}
                        >
                            Discard
                        </Button>
                    ) : null}
                </div>
            ) : null}
            {guard.dialog}
        </form>
    );
}
