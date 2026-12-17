import type { EmailBrand, EmailDocument, EmailLook } from "@saroh/email-blocks";

/**
 * One email as `GET customer-emails/:key` answers it (ADR-012, U7): its
 * messages (an invoice row has three), each with Saroh's words, the
 * business's draft and published words, and the Look every email shares.
 */
export interface EmailDetailInfo {
    key: string;
    label: string;
    /** For the preview and a test send: sample customer Meera. */
    sample: string;
}

export interface EmailMessageView {
    key: string;
    label: string;
    /** False: Saroh's words for now, only the Look changes it. */
    editable: boolean;
    details: EmailDetailInfo[];
    /** Saroh's words; null for a message whose words can't change yet. */
    default: EmailDocument | null;
    draft: EmailDocument | null;
    published: EmailDocument | null;
    /** A message whose words can't change yet: today's words, sampled. */
    preview?: EmailDocument | null;
    /** The draft's revision every save carries; 0 before the first. */
    revision: number;
    /** Why the customer got it, under the footer (design R1). */
    reason?: string | null;
}

export interface EmailLookView {
    brand: EmailBrand;
    /** The look from the website and Business details. */
    default: EmailLook;
    draft: EmailLook | null;
    published: EmailLook | null;
    revision: number;
}

export interface EmailView {
    key: string;
    label: string;
    messages: EmailMessageView[];
    look: EmailLookView;
    /**
     * A switchable email: how many customers stopped it (DEC-305); null or
     * absent for one that is always on.
     */
    stopped?: number | null;
    /** False without `comms:manage`: the editor is opened to look only. */
    canChange: boolean;
}

/** A write the editor makes: its answer, or a refusal, a 409 marked. */
export type EmailWrite<T> =
    { ok: true; data: T } | { ok: false; error: string; conflict?: boolean };
