import type { EmailBrand, EmailDocument, EmailLook } from "@saroh/email-blocks";
import { z } from "zod";

import { defineRead } from "@/lib/query/define-read";
import type { DomainKey } from "@/lib/query/keys";
import { domainKey } from "@/lib/query/keys";

/**
 * The Emails area's reads (DEC-259, DEC-303). Client-safe: keys and routes;
 * the services are paired in `access.ts`. `settings` tier: only this area's
 * own saves change them, and a provider connected anywhere reads them again
 * (`afterSettingsSave()`), so "Sending through …" follows a Connect.
 */

/** One email's switch, as the notice settings hold it; null is "Always on". */
export interface EmailSwitch {
    kind: string;
    on: boolean;
    canChange: boolean;
}

export interface EmailRow {
    key: string;
    label: string;
    goesWhen: string;
    /** The subject with details as `{Label}`: drawn as chips. */
    subject?: string;
    switch: EmailSwitch | null;
    sentBy: "business" | "saroh";
    editable: boolean;
    wording: "saroh" | "edited";
    lastEditedAt: string | null;
    lastEditedBy: string | null;
    /** When it last went to a customer; null: not yet. */
    lastSentAt?: string | null;
}

export interface EmailGroup {
    label: string;
    rows: EmailRow[];
}

export interface EmailList {
    groups: EmailGroup[];
    /** `name` ("Resend") when the API says which service it is. */
    provider: { connected: boolean; key: string | null };
    /** `comms:manage`: switches, edits and tests. */
    canChange: boolean;
}

export interface EmailDetailField {
    key: string;
    label: string;
    sample: string;
}

export interface EmailMessage {
    key: string;
    label: string;
    editable: boolean;
    details: EmailDetailField[];
    /** Null: Saroh writes this one, and its words can't change yet. */
    default: EmailDocument | null;
    draft: EmailDocument | null;
    published: EmailDocument | null;
    /**
     * An email Saroh writes: today's words with sample details, as Saroh's
     * own document, to draw it in any look. Null on an editable one.
     */
    preview?: EmailDocument | null;
    revision: number;
    /** Why the customer got it, under the footer (design R1). */
    reason?: string | null;
}

export interface LookState {
    default: EmailLook;
    draft: EmailLook | null;
    published: EmailLook | null;
    revision: number;
    /** Who the frame says it's from: name, logo, footer lines. */
    brand?: EmailBrand;
}

export interface EmailDetail {
    key: string;
    label: string;
    messages: EmailMessage[];
    look: LookState;
    /**
     * A switchable email: how many customers stopped it (DEC-305); null or
     * absent for one that is always on.
     */
    stopped?: number | null;
}

/** Who a business's emails are from (`email-sender.ts`). */
export interface EmailSender {
    fromName: string | null;
    fromNameIsDefault: boolean;
    replyTo: string | null;
    replyToIsDefault: boolean;
    /** The address the email service sends from; null with none connected. */
    fromAddress?: string | null;
}

/** A send's state, as the API words it (`sends.ts`); `send-words.ts` says it. */
export type SendStatus =
    | "QUEUED"
    | "SENT"
    | "DELAYED"
    | "DELIVERED"
    | "BOUNCED"
    | "COMPLAINED"
    | "FAILED"
    | "SUPPRESSED"
    | "CANCELLED";

/** One send of an email: when, to whom, which message, what became of it. */
export interface EmailSend {
    id: string;
    at: string;
    to: string;
    /** Which message of the email ("Invoice reminder"). */
    message: string | null;
    status: SendStatus;
    /** Why it bounced or failed, in plain words. */
    reason: string | null;
}

export interface EmailSends {
    sends: EmailSend[];
    /** The cursor for the next page; null at the end (90 days). */
    next: string | null;
}

/** A Resend connection's delivery reports: the URL to paste, and whether they come. */
export interface EmailReports {
    url: string | null;
    on: boolean;
}

export interface EmailOverview {
    /** The last 30 days. */
    counts: {
        sent: number;
        delivered: number;
        bounced: number;
        failed: number;
        notSent: number;
    };
    /** The latest bounces and failures, up to 5, each with its email. */
    problems: (EmailSend & { email: { key: string; label: string } | null })[];
    /** Null: no Resend connection, so no delivery reports. */
    reports: EmailReports | null;
    /** Whether the business has published a Look of its own; absent from an older API. */
    lookPublished?: boolean;
}

/** Every Emails read of a business: what a save there reads again. */
export const emailsKeys = (orgId: string): DomainKey =>
    domainKey("emails", orgId);

export const emailListRead = defineRead<EmailList>()({
    key: (orgId) => domainKey("emails", orgId, "list"),
    route: { path: "/api/emails", params: {} },
    tier: "settings",
});

/** An email kind key, as the API names them (`invoice`, `sign-in-code`). */
const emailKey = z
    .string()
    .min(1)
    .max(60)
    .regex(/^[a-zA-Z0-9_-]+$/);

export const emailDetailRead = defineRead<EmailDetail>()({
    key: (orgId, ask) => domainKey("emails", orgId, "email", ask.key),
    route: { path: "/api/emails/email", params: { key: emailKey } },
    tier: "settings",
});

export const emailSenderRead = defineRead<EmailSender>()({
    key: (orgId) => domainKey("emails", orgId, "sender"),
    route: { path: "/api/emails/sender", params: {} },
    tier: "settings",
});

export type EmailDetailAsk = Parameters<typeof emailDetailRead.options>[1];

/** A member a test can go to: verified addresses only, the reader first. */
export interface TestAddress {
    userId: string;
    name: string | null;
    email: string;
    you: boolean;
}

export const emailTestAddressesRead = defineRead<TestAddress[]>()({
    key: (orgId) => domainKey("emails", orgId, "test-addresses"),
    route: { path: "/api/emails/test-addresses", params: {} },
    tier: "settings",
});
/** A send cursor, as the API makes them (a message id). */
const sendCursor = z
    .string()
    .max(40)
    .regex(/^[a-zA-Z0-9]+$/)
    .optional();

export const emailSendsRead = defineRead<EmailSends>()({
    key: (orgId, ask) =>
        domainKey("emails", orgId, "sends", ask.key, ask.cursor ?? ""),
    route: {
        path: "/api/emails/sends",
        params: { key: emailKey, cursor: sendCursor },
    },
    tier: "live",
});

export const emailOverviewRead = defineRead<EmailOverview>()({
    key: (orgId) => domainKey("emails", orgId, "overview"),
    route: { path: "/api/emails/overview", params: {} },
    tier: "live",
});

export type EmailSendsAsk = Parameters<typeof emailSendsRead.options>[1];

/** One customer who stopped an email (DEC-305): their name when they are a contact. */
export interface EmailStop {
    address: string;
    name: string | null;
    contactId: string | null;
    at: string;
}

/**
 * Who stopped one email, newest first; `more` counts the rest. `stops` is
 * null for a reader without customers' details (`contact:read`): the
 * page shows the count only.
 */
export interface EmailStops {
    stops: EmailStop[] | null;
    more: number;
}

export const emailStopsRead = defineRead<EmailStops>()({
    key: (orgId, ask) => domainKey("emails", orgId, "stops", ask.key),
    route: { path: "/api/emails/stops", params: { key: emailKey } },
    tier: "live",
});

export type EmailStopsAsk = Parameters<typeof emailStopsRead.options>[1];
