"use client";

import { Button } from "@saroh/ui/button";
import { Checkbox } from "@saroh/ui/checkbox";
import { FailedState } from "@saroh/ui/data-state";
import { Field } from "@saroh/ui/field";
import { Label } from "@saroh/ui/label";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Switch } from "@saroh/ui/switch";
import { Textarea } from "@saroh/ui/textarea";
import { showError, showSuccess } from "@saroh/ui/toast";
import { lostChanges, useLeaveGuard } from "@saroh/ui/use-leave-guard";
import { MessageCircle } from "lucide-react";
import { useState } from "react";

import { SettingsHead } from "@/components/messages/settings/settings-head";
import { PageLoading } from "@/components/shared/page/page-loading";
import { runAction } from "@/lib/api/run-action";
import { saveWebchat } from "@/lib/messages/actions";
import type { WebchatSettings } from "@/lib/messages/channels";
import { GREETING_MAX } from "@/lib/messages/channels";
import {
    useChannelsSaved,
    useMessagesChannels,
} from "@/lib/messages/use-channels";
import { useOrgId } from "@/lib/query/org";

/**
 * Messages › Website chat (WA13, DEC-306 U12): the chat button on the
 * business's own site. On or off, the greeting, what it asks before the
 * first message, and "Prefer WhatsApp?" while a number is connected; a
 * preview beside them. Chats land in the inbox as "Website chat".
 */
export function WebchatScreen() {
    const channels = useMessagesChannels();
    if (channels.data?.webchat) {
        return (
            <WebchatForm
                key={JSON.stringify(channels.data.webchat)}
                settings={channels.data.webchat}
                canManage={channels.data.canManage}
                whatsapp={channels.data.whatsapp !== null}
            />
        );
    }
    if (channels.isError || channels.data) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your website chat")}
                onRetry={() => void channels.refetch()}
                retrying={channels.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="form"
            width="full"
            bare
            rows={3}
            label="Loading your website chat"
        />
    );
}

function WebchatForm({
    settings,
    canManage,
    whatsapp,
}: {
    settings: WebchatSettings;
    canManage: boolean;
    whatsapp: boolean;
}) {
    const orgId = useOrgId();
    const saved = useChannelsSaved();
    const [draft, setDraft] = useState(settings);
    const [wrong, setWrong] = useState(false);
    const [saving, setSaving] = useState(false);
    const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
    const guard = useLeaveGuard({
        dirty,
        lost: lostChanges("your website chat"),
    });
    const set = (change: Partial<WebchatSettings>) =>
        setDraft((d) => ({ ...d, ...change }));
    const off = !canManage || saving;

    const save = async () => {
        const greeting = draft.greeting.trim();
        if (!greeting) {
            setWrong(true);
            return;
        }
        setSaving(true);
        const res = await runAction(() =>
            saveWebchat({ ...draft, greeting }, orgId),
        );
        setSaving(false);
        if (!res) return;
        if (!res.ok) {
            showError(res.error, "Nothing has changed.");
            return;
        }
        guard.release();
        showSuccess(
            draft.on ? "Saved. The chat shows on your website." : "Saved.",
        );
        await saved();
    };

    return (
        <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
                e.preventDefault();
                void save();
            }}
        >
            <SettingsHead
                title="Website chat"
                description="A chat button on your website. Visitors write to you, and their messages land in your inbox."
            />
            {!canManage ? (
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    Only someone who manages messages can change these.
                </p>
            ) : null}
            <div className="grid gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_320px]">
                <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
                    <h3 data-ph-unmask="" className="text-[15px] font-semibold">
                        The chat button on your website
                    </h3>
                    <Preview draft={draft} whatsapp={whatsapp} />
                    <Field
                        label="Greeting"
                        holdsData
                        error={
                            wrong
                                ? "Write a greeting, so visitors know what to ask."
                                : undefined
                        }
                    >
                        {(control) => (
                            <Textarea
                                {...control}
                                rows={2}
                                maxLength={GREETING_MAX}
                                value={draft.greeting}
                                disabled={off}
                                onChange={(e) => {
                                    setWrong(false);
                                    set({ greeting: e.target.value });
                                }}
                            />
                        )}
                    </Field>
                    <fieldset className="flex flex-col gap-2">
                        <legend
                            data-ph-unmask=""
                            className="mb-1 text-sm font-medium"
                        >
                            Ask for
                        </legend>
                        <Tick
                            id="webchat-ask-name"
                            label="Name"
                            checked={draft.askName}
                            disabled={off}
                            onChange={(askName) => set({ askName })}
                        />
                        <Tick
                            id="webchat-ask-contact"
                            label="Email or phone"
                            checked={draft.askContact}
                            disabled={off}
                            onChange={(askContact) => set({ askContact })}
                        />
                        <p
                            data-ph-unmask=""
                            className="text-[12.5px] text-muted-foreground"
                        >
                            So you can answer after they close the page.
                            Visitors may leave them empty.
                        </p>
                    </fieldset>
                    <fieldset className="flex flex-col gap-2">
                        <legend
                            data-ph-unmask=""
                            className="mb-1 text-sm font-medium"
                        >
                            Also offer
                        </legend>
                        <Tick
                            id="webchat-offer-wa"
                            label="Chat on WhatsApp"
                            checked={draft.offerWhatsApp}
                            disabled={off}
                            onChange={(offerWhatsApp) => set({ offerWhatsApp })}
                        />
                        {!whatsapp ? (
                            <p
                                data-ph-unmask=""
                                className="text-[12.5px] text-muted-foreground"
                            >
                                Shows once your WhatsApp number is connected.
                            </p>
                        ) : null}
                    </fieldset>
                </section>
                <aside className="flex flex-col gap-4">
                    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
                        <h3
                            data-ph-unmask=""
                            className="text-[15px] font-semibold"
                        >
                            When it shows
                        </h3>
                        <div className="flex items-center justify-between gap-3">
                            <span
                                id="webchat-on"
                                data-ph-unmask=""
                                className="text-sm"
                            >
                                Chat button on your website
                            </span>
                            <Switch
                                aria-labelledby="webchat-on"
                                checked={draft.on}
                                disabled={off}
                                onCheckedChange={(on) => set({ on })}
                            />
                        </div>
                    </section>
                    <section className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
                        <h3
                            data-ph-unmask=""
                            className="text-[15px] font-semibold"
                        >
                            Where it goes
                        </h3>
                        <p
                            data-ph-unmask=""
                            className="text-sm text-muted-foreground"
                        >
                            Chats land in Messages as &quot;Website chat&quot;.
                            Use &quot;Who is this?&quot; to add a visitor to
                            your customers.
                        </p>
                    </section>
                </aside>
            </div>
            {canManage ? (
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
                            onClick={() => setDraft(settings)}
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

function Tick({
    id,
    label,
    checked,
    disabled,
    onChange,
}: {
    id: string;
    label: string;
    checked: boolean;
    disabled: boolean;
    onChange: (on: boolean) => void;
}) {
    return (
        <div className="flex items-center gap-2.5 coarse:min-h-11">
            <Checkbox
                id={id}
                checked={checked}
                disabled={disabled}
                onCheckedChange={(on) => onChange(on === true)}
            />
            <Label htmlFor={id} className="font-normal">
                {label}
            </Label>
        </div>
    );
}

/** What a visitor sees, in Saroh's neutral colours: the site's own come from its look. */
function Preview({
    draft,
    whatsapp,
}: {
    draft: WebchatSettings;
    whatsapp: boolean;
}) {
    const asks = [
        draft.askName ? "Your name" : null,
        draft.askContact ? "email or phone" : null,
    ].filter(Boolean);
    return (
        <div
            aria-hidden
            className="flex flex-col items-end gap-2 rounded-md bg-muted p-4"
        >
            <div className="w-full max-w-72 overflow-hidden rounded-lg border border-border bg-background text-[13px] shadow-sm">
                <p
                    data-ph-unmask=""
                    className="border-b border-border px-3 py-2 font-semibold"
                >
                    Your business
                </p>
                <div className="flex flex-col gap-2 p-3">
                    <p className="rounded-md bg-muted px-2.5 py-1.5">
                        {draft.greeting.trim() || "…"}
                    </p>
                    {asks.length > 0 ? (
                        <p className="rounded-md border border-border px-2.5 py-1.5 text-muted-foreground">
                            {asks.join(" and ")}
                        </p>
                    ) : null}
                    {draft.offerWhatsApp && whatsapp ? (
                        <p data-ph-unmask="" className="text-muted-foreground">
                            Prefer WhatsApp? Chat there
                        </p>
                    ) : null}
                </div>
            </div>
            <span className="flex size-10 items-center justify-center rounded-full bg-foreground text-background">
                <MessageCircle className="size-5" />
            </span>
        </div>
    );
}
