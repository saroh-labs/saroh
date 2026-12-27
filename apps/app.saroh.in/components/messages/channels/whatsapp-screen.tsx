"use client";

import { Button } from "@saroh/ui/button";
import { RadioCards } from "@saroh/ui/choice-group";
import { ConfirmDialog } from "@saroh/ui/confirm-dialog";
import { EmptyState, FailedState, LoadingState } from "@saroh/ui/data-state";
import { Input } from "@saroh/ui/input";
import { IntentLink } from "@saroh/ui/intent-link";
import { Label } from "@saroh/ui/label";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { showError, showSuccess } from "@saroh/ui/toast";
import { Unplug } from "lucide-react";
import { useId, useState } from "react";

import { StatusBadge } from "@/components/shared/lists/status-badge";
import { runAction } from "@/lib/api/run-action";
import {
    connectWhatsApp,
    connectWhatsAppManually,
    disconnectWhatsApp,
} from "@/lib/messages/actions";
import type {
    MessagesChannels,
    WhatsAppChannel,
} from "@/lib/messages/channels";
import { limitWords, qualityWords } from "@/lib/messages/channels";
import { startEmbeddedSignup } from "@/lib/messages/embedded-signup";
import {
    useChannelsSaved,
    useMessagesChannels,
} from "@/lib/messages/use-channels";
import { useOrgId } from "@/lib/query/org";

const CARD = "flex flex-col gap-4 rounded-lg border border-border bg-card p-5";

/**
 * Messages › WhatsApp (DEC-306, WA1): connecting the business's own number
 * through Meta's Embedded Signup, recommending it keeps the WhatsApp
 * Business app (coexistence), then the connected number with what Meta
 * says of it. Honest when connecting isn't set up on this Saroh.
 */
export function WhatsAppScreen() {
    const channels = useMessagesChannels();
    if (channels.isError && !channels.data) {
        return (
            <FailedState
                data-ph-unmask=""
                title={couldntLoad("your WhatsApp")}
                onRetry={() => void channels.refetch()}
                retrying={channels.isFetching}
            />
        );
    }
    if (!channels.data) {
        return <LoadingState rows={3} label="Loading your WhatsApp" />;
    }
    const data = channels.data;
    return data.whatsapp ? (
        <Connected channel={data.whatsapp} canManage={data.canManage} />
    ) : (
        <NotConnected data={data} />
    );
}

type How = "app" | "new";

const HOW_OPTIONS = [
    {
        value: "app" as const,
        label: "Keep using the WhatsApp Business app",
        note: "The same number on your phone and in Saroh. Your last 6 months of chats and your contacts come in. Reply from either, and both stay in step. Best for most shops and studios.",
    },
    {
        value: "new" as const,
        label: "A number only for Saroh",
        note: "A new number, or one not on WhatsApp today. For a team that answers all day, and for sending to many people at once.",
    },
];

const STEPS: [string, string][] = [
    ["Sign in with Facebook", "The account that runs your business."],
    ["Pick your business", "Or make one. It takes a minute."],
    ["Add your number", "Scan a code with the WhatsApp Business app."],
    ["You're back here", "Your chats start coming in."],
];

function NotConnected({ data }: { data: MessagesChannels }) {
    const titleId = useId();
    const orgId = useOrgId();
    const saved = useChannelsSaved();
    const [how, setHow] = useState<How>("app");
    const [busy, setBusy] = useState(false);

    async function start() {
        if (!data.signup) return;
        setBusy(true);
        try {
            const outcome = await startEmbeddedSignup({
                ...data.signup,
                coexistence: how === "app",
            });
            if (outcome.kind === "cancelled") return;
            if (outcome.kind === "unavailable") {
                showError(
                    "Facebook's window couldn't open. Check that nothing blocks facebook.com, then try again.",
                );
                return;
            }
            if (outcome.kind === "error") {
                showError(
                    "Meta stopped before the number was added. Try again from Continue with Facebook.",
                );
                return;
            }
            const { kind: _kind, ...input } = outcome;
            const res = await runAction(() => connectWhatsApp(input, orgId));
            if (!res) return;
            if (!res.ok) {
                showError(res.error);
                return;
            }
            showSuccess("WhatsApp connected.");
            await saved();
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
            <div className="flex min-w-0 flex-col gap-5">
                <section aria-labelledby={titleId} className={CARD}>
                    <div>
                        <h2
                            id={titleId}
                            data-ph-unmask=""
                            className="text-lg font-semibold"
                        >
                            Connect your WhatsApp number
                        </h2>
                        <p
                            data-ph-unmask=""
                            className="text-sm text-muted-foreground"
                        >
                            Customers message you on WhatsApp, and you and your
                            team answer here. The number stays yours.
                        </p>
                    </div>
                    {data.signup && data.canManage ? (
                        <>
                            <RadioCards<How>
                                label="How to connect"
                                options={HOW_OPTIONS}
                                value={how}
                                onChange={setHow}
                                disabled={busy}
                            />
                            <div className="flex flex-col gap-2">
                                <p data-ph-unmask="" className="label">
                                    What happens
                                </p>
                                <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                    {STEPS.map(([title, body], i) => (
                                        <li
                                            key={title}
                                            className="rounded-md border border-border bg-muted/40 p-3 text-sm"
                                        >
                                            <span className="font-semibold">
                                                {i + 1}. {title}
                                            </span>
                                            <span className="block text-muted-foreground">
                                                {body}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    variant="brand"
                                    onClick={() => void start()}
                                    disabled={busy}
                                >
                                    {busy
                                        ? "Connecting…"
                                        : "Continue with Facebook"}
                                </Button>
                                <span
                                    data-ph-unmask=""
                                    className="text-sm text-muted-foreground"
                                >
                                    About 5 minutes. A Meta window opens and
                                    closes by itself.
                                </span>
                            </div>
                        </>
                    ) : data.signup ? (
                        <p
                            data-ph-unmask=""
                            className="text-sm text-muted-foreground"
                        >
                            Ask the owner or a manager to connect it: it needs
                            the right to manage messaging.
                        </p>
                    ) : (
                        <EmptyState
                            size="inline"
                            data-ph-unmask=""
                            title="Connecting WhatsApp isn't available yet"
                            description="Saroh is finishing Meta's checks for connecting your own number. This page opens the moment it's ready. Nothing to do until then."
                        />
                    )}
                </section>
                {data.connect.manual && data.canManage ? <ManualForm /> : null}
                <section data-ph-unmask="" className={CARD}>
                    <p data-ph-unmask="" className="label">
                        Have ready
                    </p>
                    <ul className="list-disc space-y-2 pl-5 text-sm">
                        <li>
                            <b>Your phone</b> with the WhatsApp Business app (or
                            the new number, to get a code).
                        </li>
                        <li>
                            <b>A card for Meta.</b> Meta charges per message and
                            bills you directly. You&apos;ll see the cost before
                            every broadcast.
                        </li>
                        <li>
                            <b>Your business name</b> as customers know it. Meta
                            checks it before it shows in chats.
                        </li>
                    </ul>
                </section>
            </div>
            <aside data-ph-unmask="" className={CARD}>
                <h2 className="text-sm font-semibold">
                    Once it&apos;s connected
                </h2>
                <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                    <li>Every chat in Messages, for your whole team.</li>
                    <li>
                        Booking, order and invoice updates on WhatsApp, as well
                        as email.
                    </li>
                    <li>
                        Offers to customers who said yes, with what it costs
                        shown first.
                    </li>
                    <li>
                        Message templates, sent to Meta for you and kept in
                        step.
                    </li>
                </ul>
            </aside>
        </div>
    );
}

/** Developer only (`MESSAGES_MANUAL_CONNECT=1`): ids and a token pasted. */
function ManualForm() {
    const orgId = useOrgId();
    const saved = useChannelsSaved();
    const ids = useId();
    const [values, setValues] = useState({
        token: "",
        wabaId: "",
        phoneNumberId: "",
    });
    const [busy, setBusy] = useState(false);
    const fields: [keyof typeof values, string][] = [
        ["phoneNumberId", "Phone number ID"],
        ["wabaId", "WhatsApp Business Account ID"],
        ["token", "Access token"],
    ];
    const missing = Object.values(values).some((v) => !v.trim());

    async function submit() {
        const res = await runAction(
            () =>
                connectWhatsAppManually(
                    {
                        token: values.token.trim(),
                        wabaId: values.wabaId.trim(),
                        phoneNumberId: values.phoneNumberId.trim(),
                    },
                    orgId,
                ),
            { setBusy },
        );
        if (!res) return;
        if (!res.ok) {
            showError(res.error);
            return;
        }
        showSuccess("WhatsApp connected.");
        await saved();
    }

    return (
        <form
            data-ph-unmask=""
            className={CARD}
            aria-label="Connect with your own details"
            onSubmit={(e) => {
                e.preventDefault();
                void submit();
            }}
        >
            <div>
                <h2 className="text-sm font-semibold">
                    Connect with your own details
                </h2>
                <p className="text-sm text-muted-foreground">
                    For developers: a number already on WhatsApp Cloud API, from
                    Meta&apos;s app dashboard.
                </p>
            </div>
            {fields.map(([key, label]) => (
                <div key={key} className="flex flex-col gap-1.5">
                    <Label htmlFor={`${ids}-${key}`}>{label}</Label>
                    <Input
                        id={`${ids}-${key}`}
                        type={key === "token" ? "password" : "text"}
                        autoComplete="off"
                        value={values[key]}
                        onChange={(e) =>
                            setValues((v) => ({ ...v, [key]: e.target.value }))
                        }
                    />
                </div>
            ))}
            <div>
                <Button type="submit" disabled={busy || missing}>
                    {busy ? "Connecting…" : "Connect"}
                </Button>
            </div>
        </form>
    );
}

function Connected({
    channel,
    canManage,
}: {
    channel: WhatsAppChannel;
    canManage: boolean;
}) {
    const orgId = useOrgId();
    const saved = useChannelsSaved();
    const [confirming, setConfirming] = useState(false);
    const quality = qualityWords(channel.quality);
    const limit = limitWords(channel.messagingLimit);
    const manager = channel.accountId
        ? `https://business.facebook.com/wa/manage/home/?waba_id=${encodeURIComponent(channel.accountId)}`
        : "https://business.facebook.com/wa/manage/home/";

    async function disconnect() {
        const res = await disconnectWhatsApp(orgId);
        if (!res.ok) return { ok: false, error: res.error };
        showSuccess("WhatsApp disconnected.", "Your conversations stay here.");
        await saved();
    }

    return (
        <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
            <div className="flex min-w-0 flex-col gap-5">
                <section className={CARD} aria-label="Your WhatsApp number">
                    <div className="flex flex-wrap items-center gap-3">
                        {/* A row of its own on a phone, so the number never wraps. */}
                        <div className="min-w-0 flex-1 basis-full sm:basis-0">
                            <p
                                data-ph-mask=""
                                className="font-heading text-xl font-semibold"
                            >
                                {channel.address ?? "Your number"}
                            </p>
                            <p
                                data-ph-unmask=""
                                className="text-sm text-muted-foreground"
                            >
                                <span data-ph-mask="">{channel.name}</span>
                                {channel.name ? " · " : ""}
                                {channel.coexistence
                                    ? "WhatsApp Business app and Saroh"
                                    : "Saroh only"}
                            </p>
                        </div>
                        {channel.status === "ATTENTION" ? (
                            <StatusBadge tone="attention">
                                Needs you
                            </StatusBadge>
                        ) : (
                            <StatusBadge tone="ok">Connected</StatusBadge>
                        )}
                        <Button asChild size="sm" variant="outline">
                            <a href={manager} target="_blank" rel="noreferrer">
                                Manage on Meta
                            </a>
                        </Button>
                    </div>
                </section>
                <section data-ph-unmask="" className={CARD}>
                    <div>
                        <h2 className="text-sm font-semibold">Setting up</h2>
                        <p className="text-sm text-muted-foreground">
                            Nothing here stops you answering chats.
                        </p>
                    </div>
                    <ul className="flex flex-col divide-y divide-border text-sm">
                        <li className="flex flex-wrap items-start gap-3 pb-3">
                            <div className="min-w-0 flex-1">
                                <p className="font-medium">Number confirmed</p>
                                <p className="text-muted-foreground">
                                    {channel.coexistence
                                        ? "On the WhatsApp Business app and in Saroh."
                                        : "On WhatsApp's Cloud API, through Saroh."}
                                </p>
                            </div>
                            <StatusBadge tone="ok">Done</StatusBadge>
                        </li>
                        <li className="flex flex-wrap items-start gap-3 pt-3">
                            <div className="min-w-0 flex-1 basis-full sm:basis-0">
                                <p className="font-medium">Payment on Meta</p>
                                <p className="text-muted-foreground">
                                    Replies are free. Templates and broadcasts
                                    need a card on your Meta account, which Meta
                                    bills directly.
                                </p>
                            </div>
                            <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="h-auto min-h-8 max-w-full whitespace-normal py-1.5 coarse:min-h-11"
                            >
                                <a
                                    href={manager}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    Add a card in WhatsApp Manager
                                </a>
                            </Button>
                        </li>
                    </ul>
                </section>
                {canManage ? (
                    <div>
                        <Button
                            variant="outline"
                            onClick={() => setConfirming(true)}
                        >
                            Disconnect
                        </Button>
                    </div>
                ) : null}
            </div>
            <aside data-ph-unmask="" className={CARD}>
                <h2 className="text-sm font-semibold">How it&apos;s going</h2>
                <dl className="flex flex-col gap-3 text-sm">
                    <div className="flex justify-between gap-3">
                        <dt>New people you can message a day</dt>
                        <dd className="font-semibold">
                            {limit ?? "Not known yet"}
                        </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                        <dt>Message quality</dt>
                        <dd className="font-semibold">
                            {quality ?? "Not known yet"}
                        </dd>
                    </div>
                </dl>
                <p className="text-sm text-muted-foreground">
                    The daily limit grows as you send messages people read.
                    Quality goes down when people block you or report messages.
                </p>
                <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline">
                        <IntentLink href="/messages/channels/whatsapp/health">
                            See health
                        </IntentLink>
                    </Button>
                    <Button asChild variant="outline">
                        <IntentLink href="/messages">Open inbox</IntentLink>
                    </Button>
                </div>
            </aside>
            {confirming ? (
                <ConfirmDialog
                    open
                    onOpenChange={(o) => {
                        if (!o) setConfirming(false);
                    }}
                    title="Disconnect WhatsApp?"
                    description="New messages stop coming into Saroh, and nothing is sent on WhatsApp from here. Every conversation so far stays. You can connect the number again later."
                    confirmLabel="Disconnect WhatsApp"
                    keepLabel="Keep WhatsApp"
                    icon={Unplug}
                    onConfirm={disconnect}
                />
            ) : null}
        </div>
    );
}
