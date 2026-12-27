/**
 * Everything Messages asks of Meta's WhatsApp Cloud API for a business's
 * own number (DEC-306): Embedded Signup's code exchange, subscribing the
 * app to the account, registering the number, reading the number and the
 * account, sending, templates and media. One port, so the services run on
 * the real client (`wa-graph.client.ts`) or, in tests, the fake
 * (`fake-wa-graph.ts`, `MESSAGES_FAKE=1`).
 *
 * Every call that acts for a business takes its token; nothing here stores
 * one. Nothing logs a token, a number or a message's words. Errors are
 * `SocialMetaError` (`social/meta/graph-http.ts`), whose detail keeps
 * Meta's numeric codes only.
 */

/** The DI token for the port. */
export const WA_GRAPH = Symbol("WA_GRAPH");

/** The business's number as Meta has it. */
export interface WaNumber {
    id: string;
    /** "+91 98765 43210", as Meta shows it. */
    displayPhoneNumber: string;
    verifiedName: string | null;
    /** GREEN | YELLOW | RED | UNKNOWN. */
    qualityRating: string | null;
    /** TIER_250, TIER_1K, …, UNLIMITED. */
    messagingLimit: string | null;
    /** On the WhatsApp Business app as well (coexistence). */
    coexistence: boolean;
}

/** The WhatsApp Business Account. */
export interface WaAccount {
    id: string;
    name: string | null;
    /** What Meta bills it in (ISO 4217). */
    currency: string | null;
}

/** A template as Meta lists it; the words Meta uses, kept as they come. */
export interface WaTemplate {
    id: string;
    name: string;
    language: string;
    category: string;
    status: string;
    quality: string | null;
    rejectedReason: string | null;
    components: unknown[];
}

export interface WaTemplateInput {
    name: string;
    language: string;
    category: string;
    components: unknown[];
    /** Made from a template in Meta's library. */
    libraryName?: string;
    /** A library template's website and phone, for its buttons that need them. */
    libraryButtonInputs?: unknown[];
    /** Variables written `{{first_name}}`, not `{{1}}`. */
    parameterFormat?: "NAMED";
}

/** A ready-made template in Meta's library (utility only), as Meta words it. */
export interface WaLibraryTemplate {
    name: string;
    language: string;
    category: string;
    /** What it's about: "ORDER_MANAGEMENT", "PAYMENTS", "APPOINTMENTS", …. */
    topic: string | null;
    header: string | null;
    body: string;
    /** Each button's kind and words; a URL or phone one asks for its address. */
    buttons: { type: string; text: string }[];
}

/** Who a send goes to: a phone number (wa_id) or a business-scoped user id. */
export interface WaRecipient {
    to: string;
}

export interface WaTextSend extends WaRecipient {
    body: string;
    /** The wamid it answers, shown as a quote. */
    replyTo?: string;
}

export interface WaTemplateSend extends WaRecipient {
    name: string;
    language: string;
    components?: unknown[];
}

/**
 * One day's cost of one kind of message, as Meta's `pricing_analytics`
 * reports it for the account, in its currency. The shape is read from
 * Meta's reference, not yet checked against a live account.
 */
export interface WaPricingPoint {
    /** Unix seconds the day starts. */
    start: number;
    /** MARKETING, UTILITY, AUTHENTICATION, SERVICE, … as Meta words it. */
    category: string;
    /** Messages Meta charged (or counted, for free ones). */
    volume: number;
    /** In the account's currency, as Meta gives it. */
    cost: number;
}

/**
 * What WA15 shows of the number and its account, read daily
 * (`messages.health-refresh`). Unverified against a live account: the
 * payment field (`primary_funding_id` on the account) and the Business
 * app's last-opened time (`last_onboarded_time`-like fields on the
 * number) are read from Meta's reference and may be named otherwise.
 */
export interface WaHealth {
    /** GREEN | YELLOW | RED | UNKNOWN. */
    qualityRating: string | null;
    /** TIER_250 … UNLIMITED. */
    messagingLimit: string | null;
    /** A payment method on the account; null when Meta didn't say. */
    payment: "OK" | "MISSING" | null;
    /** When the Business app was last opened on the phone (coexistence), Unix seconds. */
    appOpenedAt: number | null;
}

export interface WaGraphPort {
    /** Embedded Signup's code for the business's own token. */
    exchangeCode(code: string): Promise<{ token: string }>;
    /** Subscribe Saroh's app to the account's webhooks. */
    subscribeApp(accountId: string, token: string): Promise<void>;
    /** Register the number for the Cloud API (not for a coexistence number). */
    registerNumber(
        phoneNumberId: string,
        pin: string,
        token: string,
    ): Promise<void>;
    readNumber(phoneNumberId: string, token: string): Promise<WaNumber>;
    readAccount(accountId: string, token: string): Promise<WaAccount>;
    sendText(
        phoneNumberId: string,
        token: string,
        send: WaTextSend,
    ): Promise<{ messageId: string }>;
    sendTemplate(
        phoneNumberId: string,
        token: string,
        send: WaTemplateSend,
    ): Promise<{ messageId: string }>;
    listTemplates(
        accountId: string,
        token: string,
        after?: string,
    ): Promise<{ templates: WaTemplate[]; next: string | null }>;
    createTemplate(
        accountId: string,
        token: string,
        input: WaTemplateInput,
    ): Promise<{ id: string; status: string; category: string }>;
    deleteTemplate(
        accountId: string,
        token: string,
        name: string,
        templateId?: string,
    ): Promise<void>;
    /** Meta's library of ready-made utility templates, optionally searched. */
    listLibrary(token: string, search?: string): Promise<WaLibraryTemplate[]>;
    /** What Meta charged the account between two Unix-second times, by kind and day. */
    pricingAnalytics(
        accountId: string,
        token: string,
        range: { start: number; end: number },
    ): Promise<WaPricingPoint[]>;
    /** Quality, daily limit, payment and the Business app, for WA15. */
    readHealth(
        phoneNumberId: string,
        accountId: string,
        token: string,
    ): Promise<WaHealth>;
    /** A short-lived address for a received file, fetched with the token. */
    mediaUrl(
        mediaId: string,
        token: string,
    ): Promise<{ url: string; mimeType: string }>;
    /** The file at a {@link mediaUrl} address, as a stream; never stored. */
    fetchMedia(
        url: string,
        token: string,
    ): Promise<{ body: ReadableStream<Uint8Array>; mimeType: string }>;
    /** Tell the customer their message was read (blue ticks). */
    markRead(
        phoneNumberId: string,
        token: string,
        messageId: string,
    ): Promise<void>;
}
