/* eslint-disable @typescript-eslint/require-await -- a stand-in for a network port: async, so a failure it is told to give rejects as Meta's would */
import type { MetaErrorKind } from "../../social/meta/social-meta.port";
import { SocialMetaError } from "../../social/meta/social-meta.port";
import type {
    WaAccount,
    WaGraphPort,
    WaHealth,
    WaLibraryTemplate,
    WaNumber,
    WaPricingPoint,
    WaTemplate,
    WaTemplateInput,
    WaTemplateSend,
    WaTextSend,
} from "./wa-graph.port";

type Method = keyof WaGraphPort;

/** A few of Meta's library templates, as Meta words them. */
export const FAKE_LIBRARY: WaLibraryTemplate[] = [
    {
        name: "appointment_reminder_1",
        language: "en_US",
        category: "UTILITY",
        topic: "APPOINTMENTS",
        header: null,
        body: "Hi {{1}}, a reminder of your appointment on {{2}} at {{3}}.",
        buttons: [],
    },
    {
        name: "order_shipped_1",
        language: "en_US",
        category: "UTILITY",
        topic: "ORDER_MANAGEMENT",
        header: null,
        body: "Your order {{1}} has shipped. Track it with the button below.",
        buttons: [{ type: "URL", text: "Track order" }],
    },
    {
        name: "payment_received_1",
        language: "en_US",
        category: "UTILITY",
        topic: "PAYMENTS",
        header: null,
        body: "We got your payment of {{1}} for {{2}}. Thank you!",
        buttons: [],
    },
];

const FAKE_HEALTH = (): WaHealth => ({
    qualityRating: "GREEN",
    messagingLimit: "TIER_250",
    payment: "OK",
    appOpenedAt: null,
});

export interface FakeSend {
    phoneNumberId: string;
    messageId: string;
    text?: WaTextSend;
    template?: WaTemplateSend;
}

/**
 * WhatsApp's Graph in memory, for tests and the browser specs
 * (`MESSAGES_FAKE=1`). A code exchanges for `fake-token-<code>`; the number
 * reads as `+1 555 010 0000`; sends are kept with made-up wamids; templates
 * are kept per account, PENDING until a test changes them. `failNext(method,
 * kind)` makes the next call of that method fail that way.
 */
export class FakeWaGraph implements WaGraphPort {
    coexistence = false;
    readonly sends: FakeSend[] = [];
    readonly templates = new Map<string, WaTemplate[]>();
    readonly subscribed = new Set<string>();
    readonly registered = new Set<string>();
    /** What `pricingAnalytics` answers; a test sets it. */
    pricing: WaPricingPoint[] = [];
    /** What `readHealth` answers; a test changes it. */
    health: WaHealth = FAKE_HEALTH();
    private failures: { method: Method; error: SocialMetaError }[] = [];
    private seq = 0;

    failNext(method: Method, kind: MetaErrorKind = "unknown"): void {
        this.failures.push({
            method,
            error: new SocialMetaError(kind, `fake:${method}`),
        });
    }

    reset(): void {
        this.coexistence = false;
        this.sends.length = 0;
        this.templates.clear();
        this.subscribed.clear();
        this.registered.clear();
        this.reads.length = 0;
        this.pricing = [];
        this.health = FAKE_HEALTH();
        this.failures = [];
    }

    async exchangeCode(code: string): Promise<{ token: string }> {
        this.check("exchangeCode");
        return { token: `fake-token-${code}` };
    }

    async subscribeApp(accountId: string): Promise<void> {
        this.check("subscribeApp");
        this.subscribed.add(accountId);
    }

    async registerNumber(phoneNumberId: string): Promise<void> {
        this.check("registerNumber");
        this.registered.add(phoneNumberId);
    }

    async readNumber(phoneNumberId: string): Promise<WaNumber> {
        this.check("readNumber");
        return {
            id: phoneNumberId,
            displayPhoneNumber: "+1 555 010 0000",
            verifiedName: "Sample business",
            qualityRating: "GREEN",
            messagingLimit: "TIER_250",
            coexistence: this.coexistence,
        };
    }

    async readAccount(accountId: string): Promise<WaAccount> {
        this.check("readAccount");
        return { id: accountId, name: "Sample business", currency: "INR" };
    }

    async sendText(
        phoneNumberId: string,
        _token: string,
        text: WaTextSend,
    ): Promise<{ messageId: string }> {
        this.check("sendText");
        return this.keep({ phoneNumberId, messageId: this.wamid(), text });
    }

    async sendTemplate(
        phoneNumberId: string,
        _token: string,
        template: WaTemplateSend,
    ): Promise<{ messageId: string }> {
        this.check("sendTemplate");
        return this.keep({ phoneNumberId, messageId: this.wamid(), template });
    }

    async listTemplates(
        accountId: string,
    ): Promise<{ templates: WaTemplate[]; next: string | null }> {
        this.check("listTemplates");
        return {
            templates: [...(this.templates.get(accountId) ?? [])],
            next: null,
        };
    }

    async createTemplate(
        accountId: string,
        _token: string,
        input: WaTemplateInput,
    ): Promise<{ id: string; status: string; category: string }> {
        this.check("createTemplate");
        const t: WaTemplate = {
            id: `fake-template-${++this.seq}`,
            name: input.name,
            language: input.language,
            category: input.category,
            status: "PENDING",
            quality: null,
            rejectedReason: null,
            components: input.components,
        };
        this.templates.set(accountId, [
            ...(this.templates.get(accountId) ?? []),
            t,
        ]);
        return { id: t.id, status: t.status, category: t.category };
    }

    async listLibrary(
        _token: string,
        search?: string,
    ): Promise<WaLibraryTemplate[]> {
        this.check("listLibrary");
        const q = search?.toLowerCase();
        return FAKE_LIBRARY.filter(
            (t) => !q || `${t.name} ${t.body}`.toLowerCase().includes(q),
        );
    }

    async deleteTemplate(
        accountId: string,
        _token: string,
        name: string,
    ): Promise<void> {
        this.check("deleteTemplate");
        this.templates.set(
            accountId,
            (this.templates.get(accountId) ?? []).filter(
                (t) => t.name !== name,
            ),
        );
    }

    async mediaUrl(
        mediaId: string,
    ): Promise<{ url: string; mimeType: string }> {
        this.check("mediaUrl");
        return {
            url: `https://fake.invalid/media/${mediaId}`,
            mimeType: "image/jpeg",
        };
    }

    readonly reads: string[] = [];

    async fetchMedia(
        _url: string,
    ): Promise<{ body: ReadableStream<Uint8Array>; mimeType: string }> {
        this.check("fetchMedia");
        return {
            body: new Blob([new Uint8Array([0xff, 0xd8, 0xff])]).stream(),
            mimeType: "image/jpeg",
        };
    }

    async markRead(
        _phoneNumberId: string,
        _token: string,
        messageId: string,
    ): Promise<void> {
        this.check("markRead");
        this.reads.push(messageId);
    }

    async readHealth(): Promise<WaHealth> {
        this.check("readHealth");
        return { ...this.health };
    }

    async pricingAnalytics(): Promise<WaPricingPoint[]> {
        this.check("pricingAnalytics");
        return [...this.pricing];
    }

    /** Make the next call of a method fail with Meta's numeric code (detail "400:<code>"). */
    failNextWithCode(method: Method, code: number): void {
        this.failures.push({
            method,
            error: new SocialMetaError("unknown", `400:${code}`),
        });
    }

    private wamid(): string {
        return `wamid.fake-${++this.seq}`;
    }

    private keep(send: FakeSend): { messageId: string } {
        this.sends.push(send);
        return { messageId: send.messageId };
    }

    private check(method: Method): void {
        const i = this.failures.findIndex((f) => f.method === method);
        if (i >= 0) {
            const [failure] = this.failures.splice(i, 1);
            throw failure.error;
        }
    }
}

/** The one fake this process uses under `MESSAGES_FAKE=1`. */
export const fakeWaGraph = new FakeWaGraph();
