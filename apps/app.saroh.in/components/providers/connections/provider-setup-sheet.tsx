"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { Input } from "@saroh/ui/input";
import { Label } from "@saroh/ui/label";
import { cn } from "@saroh/ui/lib/utils";
import { showSuccess } from "@saroh/ui/toast";
import { Check, Unplug } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import {
    refusedResult,
    reportFailure,
} from "@/components/billing/plan-refusal";
import { useBusinessDetailsStep } from "@/components/organizations/business-details/use-business-details-step";
import { useModulesScreen } from "@/lib/modules/use-modules";
import {
    checkPaymentKeys,
    connectCommsProvider,
    connectPaymentProvider,
    disconnectCommsProvider,
    setStripeCheckoutStyle,
} from "@/lib/providers/actions";
import {
    cantSend,
    CONNECTABLE_COMMS,
    connectablePayments,
    needsPublicKey,
    needsWebhookSecret,
    RAZORPAY_KEY_ID,
    STRIPE_KEY_PERMISSIONS,
    stripeKeyProblems,
} from "@/lib/providers/rows";
import type {
    CommsChannel,
    ConnectedCommsProvider,
    ConnectedPaymentProvider,
    PaymentProviderName,
    PaymentWebhookSetup,
    StripeCheckoutStyle,
} from "@/lib/providers/service";
import { isTestKey, webhookFor } from "@/lib/providers/webhook";
import { asOrg, useSettingsSave } from "@/lib/settings/use-settings";
import { RadioCards } from "@saroh/ui/choice-group";
import type { ConfirmResult } from "@saroh/ui/confirm-dialog";
import { ConfirmDialog } from "@saroh/ui/confirm-dialog";
import { EmptyState } from "@saroh/ui/data-state";
import { FormSheet, FormSheetBody, FormSheetFoot } from "@saroh/ui/form-sheet";
import { OptionSelect } from "@saroh/ui/option-select";

import { runAction } from "@/lib/api/run-action";
import { IntentLink } from "@saroh/ui/intent-link";
import { useOverlayDirty } from "@saroh/ui/overlay-form";
import { Segmented } from "@saroh/ui/segmented";

import { EmailReports } from "./email-reports";
import {
    SecretInput,
    StepHeading,
    WebhookAddressStep,
    WebhookSecretStep,
} from "./payment-webhook-steps";

const LOCATIONS_HREF = "/commerce/locations";

const PAYMENT_PROVIDERS: { value: PaymentProviderName; label: string }[] = [
    { value: "RAZORPAY", label: "Razorpay" },
    { value: "CASHFREE", label: "Cashfree" },
    { value: "STRIPE", label: "Stripe" },
];

/** What each channel's adapter supports, and the secrets it reads. */
const CHANNELS: Record<
    CommsChannel,
    {
        label: string;
        providers: { value: string; label: string }[];
        fields: {
            key: string;
            label: string;
            secret?: boolean;
            optional?: boolean;
            hint?: string;
        }[];
        fromLabel: string;
        /** No send goes without it (an email address). */
        fromRequired?: boolean;
        fromHint?: string;
        /** What the provider asks of the business before it can send. */
        setup?: string;
    }
> = {
    EMAIL: {
        label: "Email",
        providers: [
            { value: "RESEND", label: "Resend" },
            { value: "SENDGRID", label: "SendGrid" },
            { value: "SMTP", label: "SMTP relay" },
        ],
        // No relay address: a key sent to a relay can't be checked, so it
        // could read "connected" and never send (review 04 H1).
        fields: [{ key: "apiKey", label: "API key", secret: true }],
        fromLabel: "Send from",
        fromRequired: true,
        fromHint:
            "An address on that domain, like hello@yourbusiness.com. Customers see your emails come from it.",
        setup: "Your own account with the email service. Add your domain there and put the DNS records it shows you where your domain is managed. Once it says the domain is verified, make an API key and paste it here.",
    },
    WHATSAPP: {
        label: "WhatsApp",
        providers: [
            { value: "META", label: "Meta (WhatsApp Cloud)" },
            { value: "TWILIO", label: "Twilio" },
        ],
        fields: [
            { key: "accessToken", label: "Access token", secret: true },
            { key: "phoneNumberId", label: "Phone number ID" },
        ],
        fromLabel: "Sending number",
        setup: "Your own WhatsApp Business number, through Meta. Meta asks you to verify your business first. Messages to someone who hasn't written to you in the last 24 hours need a template Meta has approved. Meta bills your business for these messages directly, not through Saroh.",
    },
};

/** The providers Saroh can send through on a channel (`CONNECTABLE_COMMS`). */
const sendable = (channel: CommsChannel) =>
    CHANNELS[channel].providers.filter((p) =>
        CONNECTABLE_COMMS[channel].includes(p.value),
    );
/** `wanted` when Saroh can send through it, else the channel's first. */
const firstSendable = (channel: CommsChannel, wanted?: string) =>
    sendable(channel).find((p) => p.value === wanted)?.value ??
    sendable(channel)[0].value;

const labelOfPayment = (p: string) =>
    PAYMENT_PROVIDERS.find((x) => x.value === p)?.label ?? p;
const labelOfComms = (channel: CommsChannel, p: string) =>
    CHANNELS[channel].providers.find((x) => x.value === p)?.label ?? p;

/**
 * Connect, replace or disconnect the business's payment or messaging
 * provider — the Providers page's "Set up" / "Manage", which used to link to
 * the page it was already on.
 *
 * A side sheet (`FormSheet`): the keys scroll and the button stays at the
 * foot. Keys go in and never come back out: the API seals them, so replacing
 * one means typing it again, and the sheet says so. Disconnecting is confirmed
 * rather than undone for the same reason — undoing it would need the secret
 * nobody can read back.
 */
export function ProviderSetupSheet(
    props:
        | {
              kind: "payments";
              label: string;
              trigger: string;
              urgent: boolean;
              /** The provider the sheet opens on. */
              provider?: PaymentProviderName;
              connected: ConnectedPaymentProvider[];
              /** Each provider's webhook (DEC-063); `null` when unread. */
              webhooks: PaymentWebhookSetup[] | null;
          }
        | {
              kind: "messaging";
              label: string;
              trigger: string;
              urgent: boolean;
              /** The channel the sheet opens on (Email by default). */
              channel?: CommsChannel;
              /** The provider the sheet opens on, on that channel. */
              provider?: string;
              connected: ConnectedCommsProvider[];
          },
) {
    const [open, setOpen] = useState(false);
    // Which opening this is: each one is a fresh draft.
    const [opening, setOpening] = useState(0);
    const [saving, setSaving] = useState(false);
    const save = useSettingsSave();
    // A connection made in this opening: the page reads it once the sheet
    // closes, so its "Connected" stays up until then.
    const [made, setMade] = useState(false);
    // The sheet is one provider's (its row opened it); the first the
    // edition offers when none is named.
    const provider =
        props.kind === "payments"
            ? (props.provider ??
              props.connected.find((c) => c.status === "CONNECTED")?.provider ??
              connectablePayments()[0])
            : null;
    const current =
        props.kind === "payments"
            ? props.connected.find(
                  (c) => c.provider === provider && c.status === "CONNECTED",
              )
            : undefined;
    function close() {
        setOpen(false);
        if (!made) return;
        setMade(false);
        save.saved({ shell: true });
    }
    return (
        <FormSheet
            wide
            open={open}
            trigger={
                <Button
                    size="sm"
                    variant={props.urgent ? "brand" : "outline"}
                    className="cursor-pointer"
                    aria-label={`${props.trigger} ${props.label}`}
                >
                    {props.trigger}
                </Button>
            }
            title={
                provider
                    ? current
                        ? `Change ${labelOfPayment(provider)} keys`
                        : `Connect ${labelOfPayment(provider)}`
                    : "Messaging"
            }
            description={
                props.kind === "payments"
                    ? current
                        ? "Enter the new pair. Keys are sealed when saved and are never shown again, here or anywhere."
                        : "Takes online payments, with the methods your account has switched on. Your keys are sealed when saved and are never shown again, here or anywhere."
                    : "How messages to your customers and leads are sent. Keys are sealed when saved and never shown again."
            }
            pending={saving}
            onOpen={() => {
                setOpening((n) => n + 1);
                setOpen(true);
            }}
            onClose={close}
        >
            {props.kind === "payments" && provider ? (
                <PaymentsForm
                    key={opening}
                    provider={provider}
                    current={current}
                    connected={props.connected}
                    webhooks={props.webhooks}
                    setSaving={setSaving}
                    onConnected={() => setMade(true)}
                    onDone={close}
                />
            ) : props.kind === "messaging" ? (
                <MessagingForm
                    key={opening}
                    initialChannel={props.channel ?? "EMAIL"}
                    initialProvider={props.provider}
                    connected={props.connected}
                    setSaving={setSaving}
                    onDone={() => setOpen(false)}
                />
            ) : null}
        </FormSheet>
    );
}

type Step = "keys" | "webhook" | "secret" | "style";

const STEP_NAME: Record<Step, string> = {
    keys: "Your API keys",
    webhook: "Payment updates",
    secret: "Signing secret",
    style: "Where customers pay",
};

/** Where each provider keeps its API keys, as its dashboard names it. */
const KEYS_PLACE: Record<PaymentProviderName, string> = {
    RAZORPAY: "Account & Settings › API Keys",
    CASHFREE: "Developers › API Keys",
    STRIPE: "Developers › API keys",
};

/** The step a refusal's `field` belongs to. */
const FIELD_STEP: Record<string, Step> = {
    keyId: "keys",
    keySecret: "keys",
    publicKey: "keys",
    webhookSecret: "secret",
};

/**
 * One provider's connection, a step at a time (#36): the keys, checked with
 * the provider before going on; where it sends payment updates; then its
 * signing secret, where it has one. Nothing is stored until the last step.
 * A connected provider's keys change in one step: its webhook and secret
 * stay, unless the new keys are the other mode (test or live), when the
 * webhook is set up again.
 */
function PaymentsForm({
    provider,
    current,
    connected,
    webhooks,
    setSaving,
    onConnected,
    onDone,
}: {
    provider: PaymentProviderName;
    /** Its connection now, when the keys are being changed. */
    current?: ConnectedPaymentProvider;
    connected: ConnectedPaymentProvider[];
    webhooks: PaymentWebhookSetup[] | null;
    setSaving: (saving: boolean) => void;
    /** A new connection was made: the page reads it when the sheet closes. */
    onConnected: () => void;
    onDone: () => void;
}) {
    const save = useSettingsSave();
    const name = labelOfPayment(provider);
    const [keyId, setKeyId] = useState("");
    const [keySecret, setKeySecret] = useState("");
    const [publicKey, setPublicKey] = useState(current?.publicKey ?? "");
    // Razorpay's key id is its public key (DEC-054): asked for once, checked
    // here and again by the API, and never asked for a second time.
    const razorpay = provider === "RAZORPAY";
    const stripe = provider === "STRIPE";
    const keyIdWrong =
        razorpay && keyId.trim() !== "" && !RAZORPAY_KEY_ID.test(keyId.trim());
    const missingKey = current ? needsPublicKey(current) : false;
    const missingSecret = current ? needsWebhookSecret(current) : false;
    // Where the provider sends payment updates, and whether it signs them
    // with a secret of its own (DEC-063): Razorpay does, so it is required;
    // Cashfree signs with the key secret, so it isn't asked for.
    const hook = webhookFor(webhooks, provider);
    const secretRequired = hook?.secretRequired ?? razorpay;
    const [webhookSecret, setWebhookSecret] = useState("");
    // What is missing is said once the button is pressed.
    const [tried, setTried] = useState(false);
    // Stripe: a publishable key, a restricted key and the endpoint's signing
    // secret, each checked as typed; the API's refusal goes under its field.
    const [publishable, setPublishable] = useState("");
    const [restricted, setRestricted] = useState("");
    const [refused, setRefused] = useState<{
        field: string;
        error: string;
    } | null>(null);
    const stripeKeys = { publishable, restricted, webhookSecret };

    // The saved webhook secret is kept for keys of the same mode only (the
    // API drops it otherwise), so the other mode sets the webhook up again.
    const typedKey = (stripe ? publishable : keyId).trim();
    const otherMode =
        Boolean(current?.publicKey) &&
        typedKey !== "" &&
        isTestKey(typedKey) !== isTestKey(current?.publicKey ?? "");
    const signs = secretRequired || stripe;
    const secretKept =
        Boolean(current) && !missingSecret && signs && !otherMode;
    // A refusal that names the secret opens every step.
    const [allSteps, setAllSteps] = useState(false);
    const changing =
        Boolean(current) &&
        !missingKey &&
        !missingSecret &&
        !(signs && otherMode) &&
        !allSteps;
    const steps: Step[] = changing
        ? ["keys"]
        : stripe
          ? ["keys", "webhook", "secret", "style"]
          : secretRequired
            ? ["keys", "webhook", "secret"]
            : ["keys", "webhook"];
    const [at, setAt] = useState(0);
    const step = steps[Math.min(at, steps.length - 1)];
    const last = step === steps[steps.length - 1];
    const [done, setDone] = useState(false);

    // Each step starts read from its top.
    const stepLine = useRef<HTMLParagraphElement>(null);
    const [moved, setMoved] = useState(false);
    useEffect(() => {
        if (moved) stepLine.current?.focus();
    }, [moved, step]);
    function go(to: Step) {
        setMoved(true);
        setTried(false);
        setAt(Math.max(0, steps.indexOf(to)));
    }

    // Where Stripe's customers pay (owner, 8 Nov 2026, DEC-208): saved at
    // once on a connected Stripe, else sent with the keys.
    const [checkoutStyle, setCheckoutStyle] = useState<StripeCheckoutStyle>(
        current?.checkoutStyle ?? "HOSTED",
    );
    const [savingStyle, setSavingStyle] = useState(false);
    async function pickCheckoutStyle(next: StripeCheckoutStyle) {
        if (next === checkoutStyle) return;
        const before = checkoutStyle;
        setCheckoutStyle(next);
        if (!current) return;
        const res = await runAction(
            () => setStripeCheckoutStyle(next, ...asOrg(save.orgId)),
            {
                setBusy: setSavingStyle,
            },
        );
        if (!res?.ok) {
            setCheckoutStyle(before);
            if (res) reportFailure(res);
            return;
        }
        showSuccess(
            next === "WINDOW"
                ? "Customers now pay on your page."
                : "Customers now pay on Stripe's page.",
        );
        // Only this tab draws it.
        save.saved();
    }

    // Stripe's keys step doesn't ask for the secret; its own step does.
    const stripeErrors = stripe
        ? stripeKeyProblems(
              stripeKeys,
              tried,
              step === "secret" ? secretKept : true,
          )
        : {};
    const errorOf = (field: string) =>
        refused?.field === field ? refused.error : undefined;
    const typed = (field: string, set: (value: string) => void) => {
        return (value: string) => {
            set(value);
            // Stripe's publishable key is both its key id and public key.
            const same =
                refused?.field === field ||
                (stripe && field === "keyId" && refused?.field === "publicKey");
            if (same) setRefused(null);
        };
    };
    const details = useBusinessDetailsStep({
        then: `connect ${name}`,
        continueLabel: "Save and connect",
    });
    const ids = {
        keys: useId(),
        keyId: useId(),
        secret: useId(),
        public: useId(),
        keyHint: useId(),
    };

    useOverlayDirty(
        !done &&
            [keyId, keySecret, publishable, restricted, webhookSecret].some(
                (value) => value.trim() !== "",
            ),
    );

    const keysIncomplete = stripe
        ? Boolean(
              stripeKeyProblems(stripeKeys, true, true).publishable ??
              stripeKeyProblems(stripeKeys, true, true).restricted,
          )
        : !keyId.trim() || !keySecret.trim() || keyIdWrong;
    const secretIncomplete = stripe
        ? Boolean(stripeKeyProblems(stripeKeys, true, secretKept).webhookSecret)
        : secretRequired && !secretKept && !webhookSecret.trim();
    const incomplete =
        step === "keys"
            ? keysIncomplete
            : step === "secret"
              ? secretIncomplete
              : false;

    const keys = stripe
        ? {
              // The publishable key is the key's id and what the checkout
              // opens with.
              keyId: publishable.trim(),
              keySecret: restricted.trim(),
              publicKey: publishable.trim(),
          }
        : {
              keyId: keyId.trim(),
              keySecret: keySecret.trim(),
              ...(!razorpay && publicKey.trim()
                  ? { publicKey: publicKey.trim() }
                  : {}),
          };

    /** Says a refusal under its field, on that field's step; else as a toast. */
    function refuse(res: {
        error: string;
        field?: string;
        plan?: unknown;
    }): boolean {
        const to = res.field && !res.plan ? FIELD_STEP[res.field] : undefined;
        if (!to || !res.field) return false;
        if (!steps.includes(to)) setAllSteps(true);
        setRefused({ field: res.field, error: res.error });
        // After `allSteps` the steps are the full list, in the same order.
        setMoved(true);
        setAt(to === "keys" ? 0 : 2);
        return true;
    }

    async function next() {
        setTried(true);
        if (incomplete) return;
        if (!last) {
            // The keys are checked with the provider before the webhook is
            // set up with them, so a wrong one is caught on its own step.
            if (step === "keys") {
                const res = await runAction(
                    () =>
                        checkPaymentKeys(
                            { provider, ...keys },
                            ...asOrg(save.orgId),
                        ),
                    { setBusy: setSaving },
                );
                if (!res) return;
                if (!res.ok) {
                    if (!refuse(res)) reportFailure(res);
                    return;
                }
            }
            return go(steps[at + 1]);
        }
        // Online payments are invoiced: the registered address first
        // (DEC-068), asked here, then the keys are saved.
        const res = await runAction(
            () =>
                details.run(() =>
                    connectPaymentProvider(
                        {
                            provider,
                            ...keys,
                            ...(signs && webhookSecret.trim()
                                ? { webhookSecret: webhookSecret.trim() }
                                : {}),
                            ...(stripe ? { checkoutStyle } : {}),
                        },
                        ...asOrg(save.orgId),
                    ),
                ),
            { setBusy: setSaving },
        );
        if (!res) return;
        if (!res.ok) {
            // At the plan's connections limit (U13): its notice, not a toast.
            if (!refuse(res)) reportFailure(res);
            return;
        }
        if (current) {
            showSuccess(`${name} keys saved.`);
            onDone();
            save.saved({ shell: true });
            return;
        }
        onConnected();
        setDone(true);
    }

    if (done) {
        const others = connected.filter(
            (c) => c.provider !== provider && c.status === "CONNECTED",
        ).length;
        return (
            <>
                <FormSheetBody className="gap-4">
                    <span
                        aria-hidden
                        className="flex size-10 items-center justify-center rounded-full bg-success-subtle text-success-subtle-foreground"
                    >
                        <Check className="size-5" />
                    </span>
                    <div className="grid gap-1.5">
                        <h3
                            data-ph-unmask=""
                            className="text-[16px] font-semibold"
                        >
                            {name} is connected
                        </h3>
                        <p
                            role="status"
                            className="text-pretty text-[13.5px] leading-normal text-muted-foreground"
                        >
                            {isTestKey(typedKey)
                                ? "Test mode: no real money moves. "
                                : null}
                            The first payment update shows on the {name} row
                            when it arrives.
                        </p>
                    </div>
                    <p className="text-pretty rounded-[10px] border border-border px-3.5 py-3 text-[13px] leading-normal">
                        {others === 0 ? (
                            `Checkout at your locations now charges through ${name}.`
                        ) : (
                            <>
                                More than one provider is connected, so each
                                location chooses which one its checkout uses.{" "}
                                <IntentLink
                                    href={LOCATIONS_HREF}
                                    className="font-medium underline underline-offset-2 hover:text-muted-foreground active:text-foreground"
                                >
                                    Choose in Locations
                                </IntentLink>
                            </>
                        )}
                    </p>
                </FormSheetBody>
                <FormSheetFoot doneOnly doneLabel="Done" />
            </>
        );
    }

    return (
        <>
            <FormSheetBody className="gap-4">
                {steps.length > 1 ? (
                    <div className="grid gap-2">
                        <p
                            ref={stepLine}
                            tabIndex={-1}
                            data-ph-unmask=""
                            className="text-[13px] font-medium text-muted-foreground outline-none"
                        >
                            Step {at + 1} of {steps.length} · {STEP_NAME[step]}
                        </p>
                        <div aria-hidden className="flex gap-1">
                            {steps.map((s, i) => (
                                <span
                                    key={s}
                                    className={cn(
                                        "h-1 flex-1 rounded-full",
                                        i <= at ? "bg-foreground" : "bg-muted",
                                    )}
                                />
                            ))}
                        </div>
                    </div>
                ) : null}

                {step === "keys" ? (
                    <>
                        {razorpay && missingKey ? (
                            <p
                                data-ph-unmask=""
                                className="rounded-[10px] bg-muted px-3.5 py-3 text-[12.5px] leading-[1.45] text-foreground"
                            >
                                Razorpay needs its key id to open your checkout
                                window, and this connection was saved without
                                one. Enter the key id and secret again to take
                                payments online.
                            </p>
                        ) : missingSecret ? (
                            <p className="rounded-[10px] bg-muted px-3.5 py-3 text-[12.5px] leading-[1.45] text-foreground">
                                This connection was saved without its webhook
                                signing secret, so {name}&apos;s payment updates
                                are refused and payments can&apos;t be
                                confirmed. Enter the keys again and the secret
                                at the last step, or close this and use Add
                                webhook secret to add it on its own.
                            </p>
                        ) : current && signs && otherMode ? (
                            <p className="rounded-[10px] bg-muted px-3.5 py-3 text-[12.5px] leading-[1.45] text-foreground">
                                {`These are ${isTestKey(typedKey) ? "test" : "live"} keys and the saved ones are ${isTestKey(typedKey) ? "live" : "test"}, so ${name}'s webhook is set up again in the next steps.`}
                            </p>
                        ) : null}
                        <section
                            aria-labelledby={ids.keys}
                            className="grid gap-3"
                        >
                            <h3
                                data-ph-unmask=""
                                id={ids.keys}
                                className="sr-only"
                            >
                                Your API keys
                            </h3>
                            <p className="text-pretty text-[12.5px] leading-[1.45] text-muted-foreground">
                                In {name}:{" "}
                                <span
                                    data-ph-unmask=""
                                    className="font-medium text-foreground"
                                >
                                    {KEYS_PLACE[provider]}
                                </span>
                                .{" "}
                                {stripe
                                    ? `Copy the publishable key, then create a restricted key with ${STRIPE_KEY_PERMISSIONS}.`
                                    : `${name} gives you two keys. Paste both here.`}
                            </p>
                            {stripe ? (
                                <>
                                    <SecretField
                                        id={ids.keyId}
                                        label="Publishable key"
                                        value={publishable}
                                        onChange={typed(
                                            "keyId",
                                            setPublishable,
                                        )}
                                        error={
                                            stripeErrors.publishable ??
                                            errorOf("keyId") ??
                                            errorOf("publicKey")
                                        }
                                        hint="Opens your checkout, so customers see it."
                                    />
                                    <SecretField
                                        id={ids.secret}
                                        label="Restricted key"
                                        value={restricted}
                                        onChange={typed(
                                            "keySecret",
                                            setRestricted,
                                        )}
                                        error={
                                            stripeErrors.restricted ??
                                            errorOf("keySecret")
                                        }
                                        hint="Never leaves Saroh."
                                        secret
                                    />
                                </>
                            ) : (
                                <>
                                    <SecretField
                                        id={ids.keyId}
                                        label={
                                            razorpay
                                                ? "Key ID (public)"
                                                : "Key ID"
                                        }
                                        value={keyId}
                                        onChange={typed("keyId", setKeyId)}
                                        invalid={
                                            keyIdWrong ||
                                            (tried && !keyId.trim())
                                        }
                                        error={
                                            keyIdWrong
                                                ? "That isn't a Razorpay key id. It starts rzp_live_ or rzp_test_."
                                                : errorOf("keyId")
                                        }
                                        hint={
                                            razorpay
                                                ? "Starts rzp_live_ or rzp_test_. It opens your checkout window, so customers see it."
                                                : undefined
                                        }
                                    />
                                    <SecretField
                                        id={ids.secret}
                                        label="Key secret"
                                        value={keySecret}
                                        onChange={typed(
                                            "keySecret",
                                            setKeySecret,
                                        )}
                                        invalid={tried && !keySecret.trim()}
                                        error={errorOf("keySecret")}
                                        hint="Show lets you check what you pasted. The secret never leaves Saroh."
                                        secret
                                    />
                                    {razorpay ? null : (
                                        <SecretField
                                            id={ids.public}
                                            label="Public key"
                                            value={publicKey}
                                            onChange={typed(
                                                "publicKey",
                                                setPublicKey,
                                            )}
                                            error={errorOf("publicKey")}
                                            optional
                                            hint="Shown to the checkout. Not a secret."
                                        />
                                    )}
                                </>
                            )}
                        </section>
                        {stripe && changing ? (
                            <CheckoutStyle
                                id={`${ids.public}-style`}
                                value={checkoutStyle}
                                onChange={pickCheckoutStyle}
                                disabled={savingStyle}
                            />
                        ) : null}
                        {changing && signs ? (
                            <p className="text-pretty text-[11.5px] leading-[1.45] text-muted-foreground">
                                {name}&apos;s webhook address and its signing
                                secret stay as they are.
                            </p>
                        ) : null}
                    </>
                ) : step === "webhook" ? (
                    <>
                        <WebhookAddressStep
                            provider={provider}
                            setup={hook}
                            testMode={isTestKey(typedKey)}
                        />
                        {signs ? null : (
                            <p className="text-pretty text-[11.5px] leading-[1.45] text-muted-foreground">
                                {name} signs its payment updates with your key
                                secret, so there&apos;s no separate secret to
                                add.
                            </p>
                        )}
                    </>
                ) : step === "secret" ? (
                    <WebhookSecretStep
                        provider={provider}
                        value={webhookSecret}
                        onChange={typed("webhookSecret", setWebhookSecret)}
                        kept={secretKept}
                        issued={stripe}
                        error={
                            (stripe ? stripeErrors.webhookSecret : undefined) ??
                            errorOf("webhookSecret")
                        }
                    />
                ) : (
                    <CheckoutStyle
                        id={`${ids.public}-style`}
                        value={checkoutStyle}
                        onChange={pickCheckoutStyle}
                        disabled={savingStyle}
                    />
                )}
            </FormSheetBody>
            <FormSheetFoot
                saveLabel={
                    !last
                        ? "Continue"
                        : current
                          ? "Save keys"
                          : `Connect ${name}`
                }
                savingLabel={last ? "Connecting…" : `Checking with ${name}…`}
                onBack={at > 0 ? () => go(steps[at - 1]) : undefined}
                stepped={steps.length > 1}
                note={
                    tried && incomplete ? (
                        <p
                            data-ph-unmask=""
                            role="alert"
                            className="text-[12.5px] font-medium text-destructive-subtle-foreground"
                        >
                            {step === "secret"
                                ? "Enter the webhook signing secret to connect."
                                : stripe
                                  ? "Check the keys marked above to go on."
                                  : keyIdWrong
                                    ? "Fix the key ID to go on."
                                    : "Enter the key ID and the key secret to go on."}
                        </p>
                    ) : null
                }
                onSubmit={next}
            />
            {details.step}
        </>
    );
}

function MessagingForm({
    initialChannel,
    initialProvider,
    connected,
    setSaving,
    onDone,
}: {
    initialChannel: CommsChannel;
    initialProvider?: string;
    connected: ConnectedCommsProvider[];
    setSaving: (saving: boolean) => void;
    onDone: () => void;
}) {
    const save = useSettingsSave();
    // Messages on (DEC-306): WhatsApp connects in Messages, not here.
    const messagesOn = Boolean(
        useModulesScreen().data?.modules.some(
            (m) => m.key === "MESSAGES" && m.lifecycle === "ENABLED",
        ),
    );
    const [channel, setChannel] = useState<CommsChannel>(initialChannel);
    const spec = CHANNELS[channel];
    const offered = sendable(channel);
    const current = connected.find(
        (c) => c.channel === channel && c.status === "CONNECTED",
    );
    const [provider, setProvider] = useState(
        firstSendable(channel, initialProvider ?? current?.provider),
    );
    const [values, setValues] = useState<Record<string, string>>({});
    const [fromAddress, setFromAddress] = useState(current?.fromAddress ?? "");
    const [tried, setTried] = useState(false);
    const [confirming, setConfirming] = useState<CommsChannel | null>(null);
    const fromId = useId();
    const providerId = useId();
    const fieldIds = useId();

    function pickChannel(next: CommsChannel) {
        const now = connected.find(
            (c) => c.channel === next && c.status === "CONNECTED",
        );
        setChannel(next);
        setProvider(firstSendable(next, now?.provider));
        setFromAddress(now?.fromAddress ?? "");
        setValues({});
        setTried(false);
    }

    const fromMissing = !!spec.fromRequired && !fromAddress.trim();
    const missing =
        fromMissing ||
        spec.fields.some((f) => !f.optional && !(values[f.key] ?? "").trim());

    async function submit() {
        setTried(true);
        if (missing) return;
        const credentials: Record<string, string> = {};
        for (const f of spec.fields) {
            const v = (values[f.key] ?? "").trim();
            if (v) credentials[f.key] = v;
        }
        const res = await runAction(
            () =>
                connectCommsProvider(
                    {
                        channel,
                        provider,
                        credentials,
                        ...(fromAddress.trim()
                            ? { fromAddress: fromAddress.trim() }
                            : {}),
                    },
                    ...asOrg(save.orgId),
                ),
            { setBusy: setSaving },
        );
        if (!res) return;
        if (!res.ok) return reportFailure(res);
        showSuccess(
            `${labelOfComms(channel, provider)} connected.`,
            `${spec.label} is sent through it.`,
        );
        onDone();
        save.saved({ shell: true });
    }

    async function disconnect(c: CommsChannel): Promise<ConfirmResult> {
        const res = await disconnectCommsProvider(c, ...asOrg(save.orgId));
        if (!res.ok) return refusedResult(res);
        showSuccess(`${CHANNELS[c].label} disconnected.`);
        onDone();
        save.saved({ shell: true });
    }

    return (
        <>
            <FormSheetBody className="gap-4">
                <Segmented
                    label="Channel"
                    block
                    value={channel}
                    onValueChange={pickChannel}
                    options={(Object.keys(CHANNELS) as CommsChannel[])
                        .filter((key) => key !== "WHATSAPP" || !messagesOn)
                        .map((key) => ({
                            value: key,
                            label: CHANNELS[key].label,
                        }))}
                />

                <Connected
                    rows={connected
                        .filter((c) => c.channel === channel)
                        .map((c) => ({
                            key: c.channel,
                            name: labelOfComms(c.channel, c.provider),
                            detail: c.fromAddress,
                            status: cantSend(c) ? "NOT_WORKING" : c.status,
                        }))}
                    onDisconnect={(key) => setConfirming(key as CommsChannel)}
                />

                {channel === "EMAIL" &&
                current?.provider === "RESEND" &&
                current.reports ? (
                    <EmailReports
                        current={{ ...current, reports: current.reports }}
                    />
                ) : null}

                <div className="grid gap-1.5">
                    <Label htmlFor={providerId}>
                        {current ? "Replace with" : "Provider"}
                    </Label>
                    <OptionSelect
                        id={providerId}
                        value={provider}
                        onValueChange={setProvider}
                        options={offered}
                    />
                </div>
                {spec.setup ? (
                    <p className="text-[12.5px] text-muted-foreground">
                        {spec.setup}
                    </p>
                ) : null}
                {spec.fields.map((f, i) => (
                    <SecretField
                        key={`${channel}-${f.key}`}
                        id={`${fieldIds}-${i}`}
                        label={f.label}
                        value={values[f.key] ?? ""}
                        onChange={(v) =>
                            setValues((x) => ({ ...x, [f.key]: v }))
                        }
                        invalid={
                            tried &&
                            !f.optional &&
                            !(values[f.key] ?? "").trim()
                        }
                        secret={f.secret}
                        optional={f.optional}
                        hint={f.hint}
                    />
                ))}
                <SecretField
                    id={fromId}
                    label={spec.fromLabel}
                    value={fromAddress}
                    onChange={setFromAddress}
                    invalid={tried && fromMissing}
                    optional={!spec.fromRequired}
                    hint={
                        spec.fromHint ??
                        "What recipients see it come from. Not a secret."
                    }
                />
            </FormSheetBody>
            <FormSheetFoot
                saveLabel={
                    current
                        ? "Save keys"
                        : `Connect ${spec.label.toLowerCase()}`
                }
                savingLabel="Connecting…"
                note={
                    tried && missing ? (
                        <p
                            data-ph-unmask=""
                            role="alert"
                            className="text-[12.5px] font-medium text-destructive-subtle-foreground"
                        >
                            {fromMissing
                                ? `Fill in every key and ${spec.fromLabel} to connect.`
                                : "Fill in every key to connect."}
                        </p>
                    ) : null
                }
                onSubmit={submit}
            />

            {confirming ? (
                <ConfirmDialog
                    open
                    onOpenChange={(o) => {
                        if (!o) setConfirming(null);
                    }}
                    title={`Disconnect ${CHANNELS[confirming].label.toLowerCase()}?`}
                    description="Messages on this channel stop being sent straight away. Ones already sent are not affected. Connecting again means entering the keys again, because they cannot be read back. This cannot be undone."
                    confirmLabel={`Disconnect ${CHANNELS[confirming].label.toLowerCase()}`}
                    keepLabel={`Keep ${CHANNELS[confirming].label.toLowerCase()}`}
                    icon={Unplug}
                    onConfirm={() => disconnect(confirming)}
                />
            ) : null}
        </>
    );
}

/** What is connected now, with the way to take it away. */
function Connected({
    rows,
    onDisconnect,
}: {
    rows: {
        key: string;
        name: string;
        detail: string | null;
        status: string;
    }[];
    onDisconnect: (key: string) => void;
}) {
    if (rows.length === 0) {
        return <EmptyState size="inline" title="Nothing is connected yet." />;
    }
    return (
        <ul className="overflow-hidden rounded-[10px] border border-border">
            {rows.map((r) => (
                <li
                    key={r.key}
                    className="flex items-center gap-3 border-b border-border px-3.5 py-2.5 last:border-b-0"
                >
                    <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium">
                            {r.name}
                        </span>
                        {r.detail ? (
                            <span className="block truncate font-mono text-[11.5px] text-muted-foreground">
                                {r.detail}
                            </span>
                        ) : null}
                    </span>
                    <Badge
                        variant={
                            r.status === "CONNECTED"
                                ? "success"
                                : r.status === "NOT_WORKING"
                                  ? "warning"
                                  : "neutral"
                        }
                    >
                        {r.status === "CONNECTED"
                            ? "Connected"
                            : r.status === "NOT_WORKING"
                              ? "Not working"
                              : "Off"}
                    </Badge>
                    {r.status === "CONNECTED" || r.status === "NOT_WORKING" ? (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => onDisconnect(r.key)}
                        >
                            Disconnect
                        </Button>
                    ) : null}
                </li>
            ))}
        </ul>
    );
}

function SecretField({
    id,
    label,
    value,
    onChange,
    secret,
    optional,
    hint,
    invalid,
    describedBy,
    error,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    secret?: boolean;
    optional?: boolean;
    hint?: string;
    /** Marks the field wrong; the words saying why are `describedBy`'s. */
    invalid?: boolean;
    /** A hint rendered outside the field, e.g. below a row of two. */
    describedBy?: string;
    /** What is wrong with it, said under it in place of the hint. */
    error?: string;
}) {
    const hintId = `${id}-hint`;
    const [shown, setShown] = useState(false);
    return (
        <div className="grid gap-1.5">
            <Label htmlFor={id}>
                {label}{" "}
                {optional ? (
                    <span className="font-normal text-muted-foreground">
                        (optional)
                    </span>
                ) : null}
            </Label>
            {secret ? (
                <SecretInput
                    id={id}
                    value={value}
                    onChange={onChange}
                    shown={shown}
                    onShown={setShown}
                    thing={label.toLowerCase()}
                    aria-invalid={invalid || error ? true : undefined}
                    aria-describedby={
                        describedBy ?? (hint || error ? hintId : undefined)
                    }
                />
            ) : (
                <Input
                    id={id}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={value}
                    className="font-mono"
                    aria-invalid={invalid || error ? true : undefined}
                    aria-describedby={
                        describedBy ?? (hint || error ? hintId : undefined)
                    }
                    onChange={(e) => onChange(e.target.value)}
                />
            )}
            {error ? (
                <p
                    id={hintId}
                    className="text-[11.5px] leading-[1.45] text-destructive"
                >
                    {error}
                </p>
            ) : hint ? (
                <p
                    id={hintId}
                    className="text-[11.5px] leading-[1.45] text-muted-foreground"
                >
                    {hint}
                </p>
            ) : null}
        </div>
    );
}

/** Where Stripe's customers pay: Stripe's page, or a window on the site. */
function CheckoutStyle({
    id,
    value,
    onChange,
    disabled,
}: {
    id: string;
    value: StripeCheckoutStyle;
    onChange: (style: StripeCheckoutStyle) => void;
    disabled: boolean;
}) {
    return (
        <section aria-labelledby={id} className="grid gap-2.5">
            <StepHeading id={id}>Where customers pay</StepHeading>
            <RadioCards
                labelledBy={id}
                value={value}
                onChange={onChange}
                disabled={disabled}
                options={[
                    {
                        value: "HOSTED",
                        label: "Pay on Stripe's page",
                        note: "Recommended. Stripe's checkout page handles each country's payment rules.",
                    },
                    {
                        value: "WINDOW",
                        label: "Pay on our page",
                        note: "A card window opens on your site, so customers never leave it.",
                    },
                ]}
            />
            <p
                data-ph-unmask=""
                className="text-pretty text-[11.5px] leading-[1.45] text-muted-foreground"
            >
                {value === "WINDOW"
                    ? "Customers pay by card in a window on your site."
                    : "Customers pay on Stripe's own checkout page, by card (Apple Pay and Google Pay included) or Link."}{" "}
                If receipts are turned on in your Stripe settings, Stripe also
                emails its own receipt, alongside Saroh&apos;s confirmation.
            </p>
        </section>
    );
}
