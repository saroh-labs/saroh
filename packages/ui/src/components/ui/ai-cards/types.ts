import type * as React from "react";

/**
 * The AI cards' data (DEC-308), drawn the same in Ask AI and in the AI
 * apps' MCP Apps bundle. These mirror `@saroh/api-contract`'s Ask AI card
 * types by shape, so this package needs no contract dependency: a caller
 * passes the contract's own objects and TypeScript checks they fit.
 */

/** A state's colour role; the state is always said in words too. */
export type AiTone =
    "success" | "warning" | "error" | "info" | "neutral" | "draft";

export interface AiCardLinkData {
    label: string;
    href: string;
}

export interface AiProductsData {
    title: string;
    items: readonly {
        id: string;
        name: string;
        imageUrl: string | null;
        price: string | null;
        sold: number | null;
        amount: string | null;
        stock: number | null;
        href: string;
    }[];
    more?: number;
    link?: AiCardLinkData;
}

export interface AiTableData {
    title: string;
    columns: readonly string[];
    numeric?: readonly number[];
    rows: readonly (readonly string[])[];
    hrefs?: readonly (string | null)[];
    more?: number;
    link?: AiCardLinkData;
}

export interface AiSlotsData {
    title: string;
    serviceId: string;
    serviceName: string;
    days: readonly { label: string; range: string; startsAt: string }[];
    more?: number;
    later?: boolean;
}

export interface AiRecordData {
    title: string;
    subtitle?: string;
    person?: string;
    status?: { label: string; tone: AiTone };
    fields: readonly { label: string; value: string; mono?: boolean }[];
    link?: AiCardLinkData;
}

export interface AiStatData {
    title: string;
    period: string;
    figure: string;
    compare?: string;
    bars?: readonly { label: string; value: number }[];
    link?: AiCardLinkData;
}

export type AiInfoCardData =
    | { kind: "products"; data: AiProductsData }
    | { kind: "table"; data: AiTableData }
    | { kind: "slots"; data: AiSlotsData }
    | { kind: "record"; data: AiRecordData }
    | { kind: "stat"; data: AiStatData };

/** A draft to confirm, as `askAiDraftCard` carries it (the fields the cards read). */
export interface AiDraftData {
    draftId: string;
    tool: string;
    kind:
        | "product"
        | "service"
        | "hours"
        | "booking"
        | "order"
        | "customer"
        | "blog_post"
        | "section"
        | "image"
        | "reminder"
        | "invitation"
        | "membership"
        | "time_off"
        | "website";
    action: "create" | "edit";
    status:
        | "drafted"
        | "saving"
        | "confirmed"
        | "failed"
        | "undone"
        | "expired"
        | "refused"
        | "handed_off";
    targetId: string | null;
    targetName: string;
    fields: readonly {
        field: string;
        label: string;
        old: unknown;
        new: unknown;
        /** Said on the card but not done by Confirm, so never counted. */
        skipped?: boolean;
    }[];
    missing: readonly { field: string; label: string }[];
    refusal: {
        reason: string;
        words: string;
        existingId: string | null;
    } | null;
    note: string | null;
    expiresAt: string;
    checks?: readonly {
        id: string;
        field: string;
        words: string;
        why: string;
    }[];
    /** Confirmed or failed: what the write did, stored with the draft. */
    outcome?: AiDraftOutcome | null;
    /** Finished in the Saroh app at this path (an AI app's invite): no Confirm. */
    finishIn?: string | null;
    /** Read back once confirmed: whether Undo still works on it. */
    canUndo?: boolean;
}

/** What a draft's write did (`askAiDraftOutcome`): its words, counts and values. */
export interface AiDraftOutcome {
    words: string;
    sent: number | null;
    skipped: number | null;
    values: readonly {
        label: string;
        value: string;
        kind: "link" | "text";
    }[];
    /** Failed with nothing written: Confirm may be tried again. */
    canRetry: boolean;
}

/**
 * How a card draws a link: the app passes its own (client-side routing),
 * the MCP bundle one that opens Saroh. Absent, a plain `<a>`.
 */
export type AiLink = React.ComponentType<{
    href: string;
    className?: string;
    children: React.ReactNode;
}>;
