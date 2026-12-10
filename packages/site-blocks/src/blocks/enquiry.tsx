"use client";

import { useEffect, useId, useState } from "react";

import type { LookId, RenderedEnquiry } from "@saroh/block-contract";
import {
    choiceOptions,
    resolveVariant,
    sitePagePathOf,
} from "@saroh/block-contract";
import { NO_CAPTURE_ATTRS, NO_CAPTURE_CLASS } from "../consent-events";
import { cn } from "../lib/utils";
import { SitePhoneInput } from "../phone-input";

import type { SignedInCustomer } from "../account/api";
import type { SendResult } from "../account/messages";
import { destructiveAlertClasses } from "../alert";
import { DEFAULT_API_URL } from "../api-url";
import type { LookProps } from "../look-context";
import type { BusinessReach } from "../reach-links";
import { useTestRelease } from "../test-release/context";
import { TestReleaseStop } from "../test-release/test-release-stop";
import { isTestReleaseRefusal } from "../test-release/words";
import { ctaClasses } from "./cta";
import { EnquiryPhoto } from "./enquiry-photo";
import { EnquiryReason } from "./enquiry-reason";
import { EnquirySplit } from "./enquiry-split";
import { FRONT_TYPE, frontButton } from "./look-front";

/**
 * `enquiry` v1 — the PUBLIC enquiry form (S3-004). It renders the fields
 * snapshotted into the publication and, on submit, POSTs to the guardless
 * public endpoint:
 *
 *   POST ${NEXT_PUBLIC_API_URL}/public/forms/${formId}/submit
 *   body: { data: Record<string,string>, idempotencyKey, pagePath? }
 *
 * `pagePath` is the page the form is on (DEC-235), the path alone and never
 * a private page's (`sitePagePathOf`), so the page's results count it.
 *
 * The endpoint derives the owning organization from the Form (never from this
 * client), validates `data` against the Form's fields, and creates the
 * contact + lead. The Form is kept in sync with these snapshotted fields by the
 * editor on save, so what the visitor fills in is exactly what the API expects.
 *
 * A section with no `formId` (never synced) renders nothing rather than POST to
 * a broken URL. `idempotencyKey` is stable per mount so a double-click / retry
 * can't create two leads.
 *
 * On a test release (DEC-071, T6) Send posts nothing: the form says what the
 * live site would do with it instead. The API refuses a post from a test
 * host on its own too (409 `TEST_RELEASE`), and that answer reads the same.
 */

type SubmitState =
    | { kind: "idle" }
    | { kind: "submitting" }
    | { kind: "success" }
    | { kind: "error"; message: string }
    /** A test release: nothing was sent, and the form says why. */
    | { kind: "test-release" };

/** What the live site does with an enquiry, for a test release's stop. */
const ENQUIRY_LIVE = "this form sends your message to the business";
/** And with a message to the customer's thread. */
const THREAD_LIVE = "this sends your message to the business's inbox";

/**
 * The message a link asked for: `?about=` names a product "Ask about
 * ordering" sent (G13), `?join=` a plan "Ask about joining" sent (G9),
 * `?pack=` a class pack "Ask about this pack" sent (G20).
 */
export function askedFromSearch(search: string): string | null {
    const read = (key: string) => {
        const value = new URLSearchParams(search).get(key)?.trim() ?? "";
        return value.length > 0 ? value.slice(0, 200) : null;
    };
    const plan = read("join");
    if (plan) return `I'd like to join ${plan}. `;
    const pack = read("pack");
    if (pack) return `I'd like to buy ${pack}. `;
    const product = read("about");
    return product ? `I'd like to order ${product}. ` : null;
}

function askedFromUrl(): string | null {
    try {
        return askedFromSearch(window.location.search);
    } catch {
        return null;
    }
}

/** The site's words when the form couldn't be read. */
export const ENQUIRY_FALLBACK_ERROR =
    "Something went wrong. Please check your details and try again.";

/**
 * What a refused enquiry says to the visitor (UX-066), from the API's error
 * envelope `{ error: { message, details: { field, reason } } }`. A bad email
 * and a missing answer are named in words, by the field's label; anything
 * else is the general line. The API's own message is never shown: it is
 * written for developers ("Field \"email\" must be a valid email").
 */
export function enquiryErrorMessage(
    body: unknown,
    fields: RenderedEnquiry["fields"],
): string {
    const envelope = body as {
        error?: { details?: { field?: unknown; reason?: unknown } };
    } | null;
    const details = envelope?.error?.details;
    const field = fields.find((f) => f.name === details?.field);
    const label = (
        field?.label.trim() ? field.label : (field?.name ?? "")
    ).trim();
    if (details?.reason === "invalid_email") {
        return "That email doesn't look right. Check for a missing @ or a typo.";
    }
    if (details?.reason === "invalid_choice") return "Pick one of the choices.";
    if (details?.reason === "required") {
        return label
            ? `Please fill in ${label.toLowerCase()}.`
            : "Please fill in every box marked required.";
    }
    return ENQUIRY_FALLBACK_ERROR;
}

/** Map an enquiry field type to the native input type / control. */
/**
 * What the browser may fill a field with: an email or a phone by its type,
 * a name by what the form calls it. Anything else is left to the browser.
 */
export function autoCompleteFor(field: {
    type: RenderedEnquiry["fields"][number]["type"];
    name: string;
}): string | undefined {
    if (field.type === "email") return "email";
    if (field.type === "tel") return "tel";
    if (field.type === "textarea") return undefined;
    return /^(full[\s_-]?)?name$/i.test(field.name.trim()) ? "name" : undefined;
}

function inputTypeFor(type: RenderedEnquiry["fields"][number]["type"]): string {
    switch (type) {
        case "email":
            return "email";
        case "tel":
            return "tel";
        default:
            return "text";
    }
}

/**
 * A signed-in customer's message thread (round-2 A13), handed in by the live
 * site while the account area is on and someone is signed in. With it, the
 * Contact page's form writes to the business in the customer's thread —
 * the reply comes to their Messages — instead of starting an enquiry.
 */
export interface EnquiryThread {
    businessName: string;
    customer: SignedInCustomer;
    send: (text: string) => Promise<SendResult>;
    /** The account's Messages tab, where the reply shows. */
    messagesHref: string;
}

export default function EnquirySection({
    content,
    apiUrl = DEFAULT_API_URL,
    thread = null,
    look,
    isOwnerPreview,
    reach = null,
}: LookProps & {
    content: RenderedEnquiry;
    /** Base URL of the public API. See {@link DEFAULT_API_URL}. */
    apiUrl?: string;
    /** Signed in on the live site: the form writes to their thread. */
    thread?: EnquiryThread | null;
    /** The public contact read, for the split layout's ways to reach (U6). */
    reach?: BusinessReach | null;
}) {
    return thread && content.formId ? (
        <ThreadForm content={content} thread={thread} look={look} />
    ) : (
        <EnquiryForm
            content={content}
            apiUrl={apiUrl}
            look={look}
            reach={reach}
            isOwnerPreview={isOwnerPreview}
        />
    );
}

/** A box's problem before sending, in words; the layouts (U6) only. */
export function fieldProblems(
    fields: RenderedEnquiry["fields"],
    values: Record<string, string>,
): Record<string, string> {
    const problems: Record<string, string> = {};
    for (const field of fields) {
        const value = (values[field.name] ?? "").trim();
        let label = (field.label.trim() || field.name).toLowerCase();
        // "What is it about?" reads "fill in what is it about.", not "?.".
        while (/[?:.]$/.test(label)) label = label.slice(0, -1);
        if (value === "") {
            if (field.required) {
                problems[field.name] =
                    field.type === "choice"
                        ? "Pick one of the choices."
                        : `Please fill in ${label}.`;
            }
        } else if (field.type === "email" && !emailShaped(value)) {
            problems[field.name] =
                "That email doesn't look right. Check for a missing @ or a typo.";
        } else if (
            field.type === "choice" &&
            !choiceOptions(field).includes(value)
        ) {
            problems[field.name] = "Pick one of the choices.";
        }
    }
    return problems;
}

/**
 * Something@something.something with no space: a typo catch, not a check
 * (the API checks). Linear, with no regular expression to backtrack.
 */
function emailShaped(value: string): boolean {
    const at = value.indexOf("@");
    const domain = value.slice(at + 1);
    const dot = domain.lastIndexOf(".");
    return (
        at > 0 &&
        !domain.includes("@") &&
        dot > 0 &&
        dot < domain.length - 1 &&
        !/\s/.test(value)
    );
}

/** The line over Send when boxes need a look (U6). */
export function problemsLine(count: number): string {
    return `${count === 1 ? "One box needs" : `${count} boxes need`} a look before this can go. Nothing was sent yet.`;
}

function EnquiryForm({
    content,
    apiUrl,
    look,
    reach,
    isOwnerPreview,
}: {
    content: RenderedEnquiry;
    apiUrl: string;
    /** The site's look (DEC-172, U7); absent is Classic. */
    look?: LookId;
    reach: BusinessReach | null;
    isOwnerPreview?: boolean;
}) {
    // The 5 Dec layouts (U6) frame the same form, and say each box's
    // problem under it; the stacked default draws exactly as before.
    const layout = resolveVariant("enquiry", content);
    const fielded = layout !== "default";
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    // A stable id per mount for accessible label ids.
    const baseId = useId();
    // A stable idempotency key per mount so a double-click / retry can't create
    // two leads. Lazy `useState` initializer runs exactly once.
    const [idempotencyKey] = useState(() =>
        typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : Math.random().toString(36).slice(2),
    );

    const [values, setValues] = useState<Record<string, string>>({});
    const [state, setState] = useState<SubmitState>({ kind: "idle" });
    const testRelease = useTestRelease() !== null;

    // "Ask about ordering" on a product page (G13) links here with
    // `?about=<product>`, and "Ask about joining" on a Plans block (G9) with
    // `?join=<plan>`: the message starts with it, and the visitor finishes
    // it. Read after mount, so the server's markup stays the same for
    // everyone.
    const messageField =
        content.fields.find((f) => f.type === "textarea")?.name ?? null;
    useEffect(() => {
        if (!messageField) return;
        const asked = askedFromUrl();
        if (!asked) return;
        // After this render, as an answer from the address bar.
        const timer = setTimeout(() => {
            setValues((prev) =>
                prev[messageField] ? prev : { ...prev, [messageField]: asked },
            );
        }, 0);
        return () => clearTimeout(timer);
    }, [messageField]);

    // No backing Form → nothing to submit against. Render nothing.
    if (!content.formId) return null;

    const formId = content.formId;
    const submitting = state.kind === "submitting";

    async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (fielded) {
            const problems = fieldProblems(content.fields, values);
            setFieldErrors(problems);
            const count = Object.keys(problems).length;
            if (count > 0) {
                setState({ kind: "error", message: problemsLine(count) });
                return;
            }
        }
        if (testRelease) {
            setState({ kind: "test-release" });
            return;
        }
        setState({ kind: "submitting" });
        try {
            const res = await fetch(
                `${apiUrl}/public/forms/${encodeURIComponent(formId)}/submit`,
                {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                        data: values,
                        idempotencyKey,
                        pagePath:
                            sitePagePathOf(window.location.pathname) ??
                            undefined,
                    }),
                },
            );

            if (res.ok) {
                setState({ kind: "success" });
                return;
            }

            if (res.status === 429) {
                setState({
                    kind: "error",
                    message:
                        "You've sent this a few times. Please wait a moment and try again.",
                });
                return;
            }

            const body = (await res.json().catch(() => null)) as {
                message?: string;
            } | null;
            if (isTestReleaseRefusal(res.status, body)) {
                setState({ kind: "test-release" });
                return;
            }
            const message = enquiryErrorMessage(body, content.fields);
            // The box the API named, under it (U6 layouts).
            const named = (
                body as { error?: { details?: { field?: unknown } } } | null
            )?.error?.details?.field;
            if (fielded && typeof named === "string") {
                setFieldErrors({ [named]: message });
                setState({ kind: "error", message: problemsLine(1) });
                return;
            }
            setState({
                kind: "error",
                message,
            });
        } catch {
            setState({
                kind: "error",
                message:
                    "We couldn't reach the server. Please check your connection and try again.",
            });
        }
    }

    if (state.kind === "success" && fielded) {
        return (
            <EnquiryFrame
                layout={layout}
                content={content}
                look={look}
                reach={reach}
                isOwnerPreview={isOwnerPreview}
            >
                <div role="status" data-enquiry-sent="" className="grid gap-3">
                    <p className="font-site-heading text-site-fg text-[26px] leading-tight">
                        {content.successMessage ??
                            "Thanks, we'll be in touch soon."}
                    </p>
                    <p className="text-site-body text-[15px]">
                        Your message was sent.
                    </p>
                </div>
            </EnquiryFrame>
        );
    }
    if (state.kind === "success") {
        return (
            <section className="mx-auto w-full max-w-2xl px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]">
                <div
                    className={`border-site-border bg-site-surface ${corners(look)} border p-8 text-center`}
                >
                    <p className="text-site-fg text-lg font-medium">
                        {content.successMessage ??
                            "Thanks, we'll be in touch soon."}
                    </p>
                </div>
            </section>
        );
    }

    // The reason layout leads with what it is about (U6).
    const fields =
        layout === "reason"
            ? [
                  ...content.fields.filter((f) => f.type === "choice"),
                  ...content.fields.filter((f) => f.type !== "choice"),
              ]
            : content.fields;
    const setValue = (name: string, value: string) => {
        setValues((prev) => ({ ...prev, [name]: value }));
        if (fieldErrors[name]) {
            setFieldErrors((prev) => {
                const next = { ...prev };
                delete next[name];
                return next;
            });
        }
    };

    // The 5 Dec layouts set the name and email side by side (board
    // FTB-Enquiry B): the first text box and the first email box, when the
    // form has both; every other box runs the full width.
    const nameField = fields.find((f) => f.type === "text");
    const emailField = fields.find((f) => f.type === "email");
    const paired =
        fielded && nameField && emailField
            ? new Set([nameField, emailField])
            : new Set<(typeof fields)[number]>();
    const wide = fielded ? "sm:col-span-full" : "";
    const replyLine = fielded ? said(content.replyLine) : null;

    const send = (
        <button
            type="submit"
            disabled={submitting}
            className={submitClasses(look)}
            // The form's Send is the page's own action (U7).
            {...(look ? { "data-site-primary": "" } : {})}
        >
            {submitting ? "Sending…" : (content.submitLabel ?? "Send")}
        </button>
    );

    const form = (
        <form
            {...NO_CAPTURE_ATTRS}
            className={cn(
                `mt-8 grid gap-[var(--site-grid-gap)] ${NO_CAPTURE_CLASS}`,
                fielded && "sm:grid-cols-2",
            )}
            onSubmit={onSubmit}
            noValidate
        >
            {fields.map((field, i) => {
                const fieldId = `${baseId}-${i}`;
                const label = field.label || field.name;
                const problem = fieldErrors[field.name];
                const errorId = `${fieldId}-error`;
                const shared = {
                    id: fieldId,
                    name: field.name,
                    required: field.required ?? false,
                    value: values[field.name] ?? "",
                    disabled: submitting,
                    onChange: (
                        e: React.ChangeEvent<
                            HTMLInputElement | HTMLTextAreaElement
                        >,
                    ) => setValue(field.name, e.target.value),
                    ...(problem
                        ? {
                              "aria-invalid": true,
                              "aria-describedby": errorId,
                          }
                        : {}),
                };
                // `text-base`: under 16px, iOS Safari zooms the page
                // when a field takes focus.
                const controlClasses = `w-full max-w-full ${corners(look)} border border-site-border bg-site-surface px-3 py-2 text-base text-site-fg outline-none focus:border-site-border focus:ring-2 focus:ring-site-border `;
                const error = problem ? (
                    <p
                        id={errorId}
                        data-field-error=""
                        className={cn(destructiveAlertClasses, "w-fit")}
                    >
                        {problem}
                    </p>
                ) : null;
                if (field.type === "choice") {
                    return (
                        <ChoiceField
                            key={i}
                            field={field}
                            look={look}
                            fielded={fielded}
                            needed={content.neededLabel}
                            value={values[field.name] ?? ""}
                            disabled={submitting}
                            onPick={(value) => setValue(field.name, value)}
                            error={error}
                        />
                    );
                }
                return (
                    <div
                        key={i}
                        className={cn(
                            "grid gap-1.5",
                            !paired.has(field) && wide,
                        )}
                    >
                        <label
                            htmlFor={fieldId}
                            className="text-site-fg text-sm font-medium"
                        >
                            {label}
                            {field.required && fielded ? (
                                <NeededMark label={content.neededLabel} />
                            ) : field.required ? (
                                // The label's own colour, not a red: the
                                // glyph is the signal, and --site-fg is
                                // the one colour measured against the
                                // merchant's ground (#263). aria-hidden
                                // because the control's `required` already
                                // tells a screen reader.
                                <span aria-hidden="true">{" *"}</span>
                            ) : null}
                        </label>
                        {field.type === "textarea" ? (
                            <textarea
                                {...shared}
                                rows={4}
                                className={controlClasses}
                            />
                        ) : field.type === "tel" ? (
                            // The country code and the number (#1036),
                            // sent as E.164.
                            <SitePhoneInput
                                id={fieldId}
                                name={field.name}
                                required={field.required ?? false}
                                disabled={submitting}
                                value={values[field.name] ?? ""}
                                onValueChange={(value) =>
                                    setValue(field.name, value)
                                }
                                box={controlClasses}
                            />
                        ) : (
                            <input
                                {...shared}
                                type={inputTypeFor(field.type)}
                                autoComplete={autoCompleteFor(field)}
                                className={controlClasses}
                            />
                        )}
                        {error}
                    </div>
                );
            })}

            {state.kind === "error" ? (
                <p role="alert" className={cn(destructiveAlertClasses, wide)}>
                    {state.message}
                </p>
            ) : null}
            {state.kind === "test-release" ? (
                <div className={wide}>
                    <TestReleaseStop live={ENQUIRY_LIVE} nothing="sent" />
                </div>
            ) : null}

            {fielded ? (
                <div
                    className={cn(
                        "flex flex-wrap items-center gap-x-4 gap-y-2",
                        wide,
                    )}
                >
                    {send}
                    {replyLine ? (
                        <p
                            data-enquiry-reply-line=""
                            className="text-site-muted text-[14px]"
                        >
                            {replyLine}
                        </p>
                    ) : null}
                </div>
            ) : (
                send
            )}
        </form>
    );

    if (fielded) {
        return (
            <EnquiryFrame
                layout={layout}
                content={content}
                look={look}
                reach={reach}
                isOwnerPreview={isOwnerPreview}
            >
                {form}
            </EnquiryFrame>
        );
    }

    return (
        <section
            id="enquiry"
            className="mx-auto w-full max-w-2xl scroll-mt-20 px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]"
        >
            {content.title ? (
                <h2
                    data-site-title=""
                    className={
                        look
                            ? FRONT_TYPE[look].h2
                            : "font-site-heading text-site-fg text-3xl font-bold tracking-tight"
                    }
                >
                    {content.title}
                </h2>
            ) : null}
            {content.description ? (
                <p className="text-site-body mt-3">{content.description}</p>
            ) : null}

            {form}
        </section>
    );
}

/** The frame a 5 Dec layout (U6) draws the form, or its thanks, in. */
function EnquiryFrame({
    layout,
    ...props
}: {
    layout: string;
    content: RenderedEnquiry;
    look?: LookId;
    reach: BusinessReach | null;
    isOwnerPreview?: boolean;
    children: React.ReactNode;
}) {
    if (layout === "photo") return <EnquiryPhoto {...props} />;
    if (layout === "reason") return <EnquiryReason {...props} />;
    return <EnquirySplit {...props} />;
}

/**
 * A choice field (U6): pick one of the owner's options, drawn as chips a
 * thumb can hit (44px), each a real radio button so a keyboard and a
 * screen reader take it as one question. Its value is the option's words.
 */
function ChoiceField({
    field,
    look,
    fielded = false,
    needed,
    value,
    disabled,
    onPick,
    error,
}: {
    field: RenderedEnquiry["fields"][number];
    look?: LookId;
    /** A 5 Dec layout: the full row, and "(needed)" for a required one. */
    fielded?: boolean;
    /** The merchant's mark for a required one; absent, "(needed)". */
    needed?: string;
    value: string;
    disabled: boolean;
    onPick: (value: string) => void;
    error: React.ReactNode;
}) {
    return (
        <fieldset
            data-choice-field=""
            className={cn("grid gap-2", fielded && "sm:col-span-full")}
        >
            <legend className="text-site-fg mb-2 text-sm font-medium">
                {field.label || field.name}
                {field.required && fielded ? (
                    <NeededMark label={needed} />
                ) : field.required ? (
                    <span aria-hidden="true">{" *"}</span>
                ) : null}
            </legend>
            <div className="flex flex-wrap gap-2">
                {choiceOptions(field).map((option) => (
                    <label
                        key={option}
                        className={cn(
                            "border-site-border bg-site-surface text-site-fg has-[:checked]:bg-site-accent has-[:checked]:border-site-accent has-[:checked]:text-site-accent-fg has-[:focus-visible]:ring-site-fg inline-flex min-h-11 cursor-pointer items-center border px-4 text-[15px] has-[:focus-visible]:ring-2",
                            look ? "rounded-site-s" : "rounded-full",
                        )}
                    >
                        <input
                            type="radio"
                            name={field.name}
                            value={option}
                            checked={value === option}
                            required={field.required ?? false}
                            disabled={disabled}
                            onChange={() => onPick(option)}
                            className="sr-only"
                        />
                        {option}
                    </label>
                ))}
            </div>
            {error}
        </fieldset>
    );
}

/**
 * A required box's mark on the 5 Dec layouts, as the boards write it: the
 * word, muted, never a red. Hidden from a screen reader, which hears the
 * control's own `required`.
 */
function NeededMark({ label }: { label?: string }) {
    return (
        <span aria-hidden="true" className="text-site-muted font-normal">
            {` ${said(label) ?? "(needed)"}`}
        </span>
    );
}

/** The thread's cap (`MESSAGE_MAX` in site-accounts/thread-store.ts). */
export const THREAD_MESSAGE_MAX = 2_000;

/** A value with something in it, else null: an empty string says nothing. */
function said(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}

/**
 * The Contact page's form for a signed-in customer (A13): who they are is
 * known, so it asks only for the message, and sends it to their thread with
 * the business. The reply comes to their Messages, which the thanks links
 * to. A message a link asked for (`?about=`, `?join=`, `?pack=`) starts it,
 * as it starts an enquiry.
 */
function ThreadForm({
    content,
    thread,
    look,
}: {
    content: RenderedEnquiry;
    thread: EnquiryThread;
    /** The site's look (DEC-172, U7); absent is Classic. */
    look?: LookId;
}) {
    const fieldId = useId();
    const [text, setText] = useState("");
    const [state, setState] = useState<SubmitState>({ kind: "idle" });
    const testRelease = useTestRelease() !== null;
    const areaLabel = content.fields.find((f) => f.type === "textarea")?.label;
    const label = said(areaLabel) ?? "Message";

    useEffect(() => {
        const asked = askedFromUrl();
        if (!asked) return;
        const timer = setTimeout(() => {
            setText((prev) => prev || asked);
        }, 0);
        return () => clearTimeout(timer);
    }, []);

    const submitting = state.kind === "submitting";
    const named = thread.customer.name;
    const who = said(named) ?? thread.customer.email;

    async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting) return;
        const body = text.trim();
        if (!body) {
            setState({ kind: "error", message: "Write your message" });
            return;
        }
        if (body.length > THREAD_MESSAGE_MAX) {
            setState({
                kind: "error",
                message: "Keep it to 2,000 characters",
            });
            return;
        }
        if (testRelease) {
            setState({ kind: "test-release" });
            return;
        }
        setState({ kind: "submitting" });
        const result = await thread.send(body).catch((): SendResult => ({
            ok: false,
            message: "We couldn't reach the business. Try again in a moment.",
        }));
        if (result.ok) {
            setText("");
            setState({ kind: "success" });
        } else if ("reason" in result) {
            // The only refusal with a reason: a test release (DEC-071).
            setState({ kind: "test-release" });
        } else {
            setState({ kind: "error", message: result.message });
        }
    }

    if (state.kind === "success") {
        return (
            <section
                id="enquiry"
                className="mx-auto w-full max-w-2xl scroll-mt-20 px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]"
            >
                <div
                    role="status"
                    className={`border-site-border bg-site-surface grid justify-items-center gap-4 ${corners(look)} border p-8 text-center`}
                >
                    <p className="text-site-fg text-lg font-medium">
                        Sent. {thread.businessName} will reply in your Messages.
                    </p>
                    <a
                        href={thread.messagesHref}
                        className={cn(ctaClasses("secondary"), "w-fit")}
                    >
                        Open Messages
                    </a>
                </div>
            </section>
        );
    }

    return (
        <section
            id="enquiry"
            className="mx-auto w-full max-w-2xl scroll-mt-20 px-5 py-[var(--site-section-padding)] sm:px-[var(--site-page-margin)]"
        >
            {content.title ? (
                <h2
                    data-site-title=""
                    className={
                        look
                            ? FRONT_TYPE[look].h2
                            : "font-site-heading text-site-fg text-3xl font-bold tracking-tight"
                    }
                >
                    {content.title}
                </h2>
            ) : null}
            {content.description ? (
                <p className="text-site-body mt-3">{content.description}</p>
            ) : null}

            <form
                {...NO_CAPTURE_ATTRS}
                className={`mt-8 grid gap-[var(--site-grid-gap)] ${NO_CAPTURE_CLASS}`}
                onSubmit={(e) => void onSubmit(e)}
                noValidate
            >
                <p className="text-site-body text-sm">
                    Signed in as {who}. The reply comes to your Messages.
                </p>
                <div className="grid gap-1.5">
                    <label
                        htmlFor={fieldId}
                        className="text-site-fg text-sm font-medium"
                    >
                        {label}
                    </label>
                    <textarea
                        id={fieldId}
                        name="message"
                        required
                        rows={4}
                        maxLength={THREAD_MESSAGE_MAX}
                        value={text}
                        disabled={submitting}
                        onChange={(e) => {
                            setText(e.target.value);
                            if (state.kind === "error") {
                                setState({ kind: "idle" });
                            }
                        }}
                        className={`border-site-border bg-site-surface text-site-fg focus:border-site-border focus:ring-site-border w-full max-w-full ${corners(look)} border px-3 py-2 text-base outline-none focus:ring-2`}
                    />
                </div>

                {state.kind === "error" ? (
                    <p role="alert" className={destructiveAlertClasses}>
                        {state.message}
                    </p>
                ) : null}
                {state.kind === "test-release" ? (
                    <TestReleaseStop live={THREAD_LIVE} nothing="sent" />
                ) : null}

                <button
                    type="submit"
                    disabled={submitting}
                    className={submitClasses(look)}
                    // The form's Send is the page's own action (U7).
                    {...(look ? { "data-site-primary": "" } : {})}
                >
                    {submitting ? "Sending…" : (content.submitLabel ?? "Send")}
                </button>
            </form>
        </section>
    );
}

/**
 * A card's or a field's corners: the site's radius on Classic, as always;
 * under a look the small radius (`rounded-site-s`), never the button's
 * pill (DEC-172, U7).
 */
function corners(look?: LookId): string {
    return look ? "rounded-site-s" : "rounded-[var(--site-radius)]";
}

/** Send: Classic's primary button, or the look's one filled button. */
function submitClasses(look?: LookId): string {
    const disabled = "w-fit disabled:cursor-not-allowed disabled:opacity-60";
    return look
        ? frontButton(look, "fill", disabled)
        : cn(ctaClasses("primary"), disabled);
}
