/* eslint-disable @typescript-eslint/require-await -- a stand-in for a network port: async, so a failure it is told to give rejects as Meta's would */
import type { MetaErrorKind } from "../../social/meta/social-meta.port";
import { SocialMetaError } from "../../social/meta/social-meta.port";
import type {
    WaAccount,
    WaGraphPort,
    WaNumber,
    WaTemplate,
    WaTemplateInput,
    WaTemplateSend,
    WaTextSend,
} from "./wa-graph.port";

type Method = keyof WaGraphPort;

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
