import { ServiceUnavailableException } from "@nestjs/common";

import type { FetchFn } from "../../social/meta/graph-http";
import { metaCall, query } from "../../social/meta/graph-http";
import { GRAPH_VERSION } from "../../social/meta/meta-clients";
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

export interface WaAppKeys {
    appId: string;
    appSecret: string;
}

const str = (v: unknown): string | null =>
    typeof v === "string" && v !== "" ? v : null;

/**
 * Meta's WhatsApp Cloud API on graph.facebook.com, for a business's own
 * number (DEC-306), through Saroh Social's Graph call (`metaCall`): the
 * token in the Authorization header, form bodies whose objects are JSON, as
 * the Graph API takes them, and errors that keep numeric codes only.
 */
export class WaGraphClient implements WaGraphPort {
    constructor(
        /** Null: Embedded Signup isn't set up; only the code exchange needs it. */
        private readonly app: WaAppKeys | null,
        private readonly base = `https://graph.facebook.com/${GRAPH_VERSION}`,
        private readonly fetchFn: FetchFn = (input, init) => fetch(input, init),
    ) {}

    async exchangeCode(code: string): Promise<{ token: string }> {
        if (!this.app) {
            throw new ServiceUnavailableException(
                "WhatsApp can't be connected yet: META_APP_ID and META_APP_SECRET are not set on the API.",
            );
        }
        const r = await metaCall<{ access_token?: unknown }>(
            this.fetchFn,
            `${this.base}/oauth/access_token${query({
                client_id: this.app.appId,
                client_secret: this.app.appSecret,
                code,
            })}`,
        );
        const token = str(r.access_token);
        if (!token) throw new Error("Meta answered the code with no token");
        return { token };
    }

    async subscribeApp(accountId: string, token: string): Promise<void> {
        await metaCall(
            this.fetchFn,
            `${this.base}/${accountId}/subscribed_apps`,
            {
                method: "POST",
                token,
            },
        );
    }

    async registerNumber(
        phoneNumberId: string,
        pin: string,
        token: string,
    ): Promise<void> {
        await metaCall(this.fetchFn, `${this.base}/${phoneNumberId}/register`, {
            token,
            form: { messaging_product: "whatsapp", pin },
        });
    }

    async readNumber(phoneNumberId: string, token: string): Promise<WaNumber> {
        const r = await metaCall<Record<string, unknown>>(
            this.fetchFn,
            `${this.base}/${phoneNumberId}${query({
                fields: "display_phone_number,verified_name,quality_rating,messaging_limit_tier,is_on_biz_app",
            })}`,
            { token },
        );
        return {
            id: phoneNumberId,
            displayPhoneNumber: str(r.display_phone_number) ?? "",
            verifiedName: str(r.verified_name),
            qualityRating: str(r.quality_rating),
            messagingLimit: str(r.messaging_limit_tier),
            coexistence: r.is_on_biz_app === true,
        };
    }

    async readHealth(
        phoneNumberId: string,
        accountId: string,
        token: string,
    ): Promise<WaHealth> {
        // Unverified field names (see WaHealth): `last_onboarded_time` stands
        // for the Business app's last activity until a live coexistence
        // number shows the real one; `primary_funding_id` for the card.
        const [n, a] = await Promise.all([
            metaCall<Record<string, unknown>>(
                this.fetchFn,
                `${this.base}/${phoneNumberId}${query({
                    fields: "quality_rating,messaging_limit_tier,last_onboarded_time",
                })}`,
                { token },
            ),
            metaCall<Record<string, unknown>>(
                this.fetchFn,
                `${this.base}/${accountId}${query({ fields: "primary_funding_id" })}`,
                { token },
            ),
        ]);
        const opened = Date.parse(str(n.last_onboarded_time) ?? "");
        return {
            qualityRating: str(n.quality_rating),
            messagingLimit: str(n.messaging_limit_tier),
            payment:
                "primary_funding_id" in a
                    ? str(a.primary_funding_id)
                        ? "OK"
                        : "MISSING"
                    : null,
            appOpenedAt: Number.isFinite(opened)
                ? Math.floor(opened / 1000)
                : null,
        };
    }

    async readAccount(accountId: string, token: string): Promise<WaAccount> {
        const r = await metaCall<Record<string, unknown>>(
            this.fetchFn,
            `${this.base}/${accountId}${query({ fields: "name,currency" })}`,
            { token },
        );
        return { id: accountId, name: str(r.name), currency: str(r.currency) };
    }

    sendText(
        phoneNumberId: string,
        token: string,
        send: WaTextSend,
    ): Promise<{ messageId: string }> {
        return this.send(phoneNumberId, token, {
            to: send.to,
            type: "text",
            text: JSON.stringify({ body: send.body, preview_url: false }),
            ...(send.replyTo
                ? { context: JSON.stringify({ message_id: send.replyTo }) }
                : {}),
        });
    }

    sendTemplate(
        phoneNumberId: string,
        token: string,
        send: WaTemplateSend,
    ): Promise<{ messageId: string }> {
        return this.send(phoneNumberId, token, {
            to: send.to,
            type: "template",
            template: JSON.stringify({
                name: send.name,
                language: { code: send.language },
                components: send.components ?? [],
            }),
        });
    }

    private async send(
        phoneNumberId: string,
        token: string,
        form: Record<string, string>,
    ): Promise<{ messageId: string }> {
        const r = await metaCall<{ messages?: { id?: unknown }[] }>(
            this.fetchFn,
            `${this.base}/${phoneNumberId}/messages`,
            {
                token,
                form: {
                    messaging_product: "whatsapp",
                    recipient_type: "individual",
                    ...form,
                },
            },
        );
        const messageId = str(r.messages?.[0]?.id);
        if (!messageId) throw new Error("Meta accepted a send with no id");
        return { messageId };
    }

    async listTemplates(
        accountId: string,
        token: string,
        after?: string,
    ): Promise<{ templates: WaTemplate[]; next: string | null }> {
        const r = await metaCall<{
            data?: Record<string, unknown>[];
            paging?: { cursors?: { after?: unknown }; next?: unknown };
        }>(
            this.fetchFn,
            `${this.base}/${accountId}/message_templates${query({
                fields: "id,name,language,category,status,quality_score,rejected_reason,components",
                limit: "100",
                after,
            })}`,
            { token },
        );
        return {
            templates: (r.data ?? []).map((t) => ({
                id: str(t.id) ?? "",
                name: str(t.name) ?? "",
                language: str(t.language) ?? "",
                category: str(t.category) ?? "",
                status: str(t.status) ?? "",
                quality:
                    str(
                        (t.quality_score as { score?: unknown } | undefined)
                            ?.score,
                    ) ?? null,
                rejectedReason: str(t.rejected_reason),
                components: Array.isArray(t.components) ? t.components : [],
            })),
            next: str(r.paging?.next) ? str(r.paging?.cursors?.after) : null,
        };
    }

    async createTemplate(
        accountId: string,
        token: string,
        input: WaTemplateInput,
    ): Promise<{ id: string; status: string; category: string }> {
        const r = await metaCall<Record<string, unknown>>(
            this.fetchFn,
            `${this.base}/${accountId}/message_templates`,
            {
                token,
                form: {
                    name: input.name,
                    language: input.language,
                    category: input.category,
                    // A library template brings its own words: Meta refuses components beside it.
                    ...(input.libraryName
                        ? {
                              library_template_name: input.libraryName,
                              ...(input.libraryButtonInputs?.length
                                  ? {
                                        library_template_button_inputs:
                                            JSON.stringify(
                                                input.libraryButtonInputs,
                                            ),
                                    }
                                  : {}),
                          }
                        : { components: JSON.stringify(input.components) }),
                    ...(input.parameterFormat
                        ? { parameter_format: input.parameterFormat }
                        : {}),
                },
            },
        );
        return {
            id: str(r.id) ?? "",
            status: str(r.status) ?? "PENDING",
            category: str(r.category) ?? input.category,
        };
    }

    async listLibrary(
        token: string,
        search?: string,
    ): Promise<WaLibraryTemplate[]> {
        const r = await metaCall<{ data?: Record<string, unknown>[] }>(
            this.fetchFn,
            `${this.base}/message_template_library${query({
                search,
                limit: "100",
            })}`,
            { token },
        );
        return (r.data ?? []).flatMap((t) => {
            const name = str(t.name);
            const body = str(t.body);
            if (!name || !body) return [];
            return [
                {
                    name,
                    language: str(t.language) ?? "en_US",
                    category: str(t.category) ?? "UTILITY",
                    topic: str(t.topic),
                    header: str(t.header),
                    body,
                    buttons: (Array.isArray(t.buttons) ? t.buttons : []).map(
                        (b: Record<string, unknown>) => ({
                            type: str(b.type) ?? "",
                            text: str(b.text) ?? "",
                        }),
                    ),
                },
            ];
        });
    }

    async deleteTemplate(
        accountId: string,
        token: string,
        name: string,
        templateId?: string,
    ): Promise<void> {
        await metaCall(
            this.fetchFn,
            `${this.base}/${accountId}/message_templates${query({
                name,
                hsm_id: templateId,
            })}`,
            { method: "DELETE", token },
        );
    }

    async mediaUrl(
        mediaId: string,
        token: string,
    ): Promise<{ url: string; mimeType: string }> {
        const r = await metaCall<Record<string, unknown>>(
            this.fetchFn,
            `${this.base}/${mediaId}`,
            { token },
        );
        const url = str(r.url);
        if (!url) throw new Error("Meta gave no address for the file");
        return {
            url,
            mimeType: str(r.mime_type) ?? "application/octet-stream",
        };
    }

    /**
     * `GET /{waba}?fields=pricing_analytics…`, daily by pricing category.
     * Shape from Meta's reference (`data[].data_points[]` with `start`,
     * `pricing_category`, `volume`, `cost`); unverified on a live account.
     */
    async pricingAnalytics(
        accountId: string,
        token: string,
        range: { start: number; end: number },
    ): Promise<WaPricingPoint[]> {
        const field = `pricing_analytics.start(${Math.floor(range.start)}).end(${Math.floor(range.end)}).granularity(DAILY).dimensions(["PRICING_CATEGORY"])`;
        const r = await metaCall<{
            pricing_analytics?: { data?: { data_points?: unknown[] }[] };
        }>(
            this.fetchFn,
            `${this.base}/${accountId}${query({ fields: field })}`,
            {
                token,
            },
        );
        const points: WaPricingPoint[] = [];
        for (const d of r.pricing_analytics?.data ?? []) {
            for (const p of d.data_points ?? []) {
                const o = (p ?? {}) as Record<string, unknown>;
                const num = (v: unknown) =>
                    typeof v === "number" && Number.isFinite(v) ? v : 0;
                points.push({
                    start: num(o.start),
                    category: str(o.pricing_category) ?? "UNKNOWN",
                    volume: num(o.volume),
                    cost: num(o.cost),
                });
            }
        }
        return points;
    }

    async fetchMedia(
        url: string,
        token: string,
    ): Promise<{ body: ReadableStream<Uint8Array>; mimeType: string }> {
        // The address is Meta's answer; the token goes only to Meta's own hosts.
        if (!metaMediaHost(url))
            throw new Error("Meta's file address isn't Meta's");
        let res: Response;
        try {
            res = await this.fetchFn(url, {
                headers: { Authorization: `Bearer ${token}` },
                // A redirect would carry the token past the host check above.
                redirect: "error",
                signal: AbortSignal.timeout(60_000),
            });
        } catch (error) {
            throw new SocialMetaError(
                "retry",
                error instanceof Error ? error.name : "network",
            );
        }
        if (!res.ok || !res.body) {
            throw new SocialMetaError("media", `${res.status}:-`);
        }
        return {
            body: res.body,
            mimeType:
                res.headers.get("content-type") ?? "application/octet-stream",
        };
    }

    async markRead(
        phoneNumberId: string,
        token: string,
        messageId: string,
    ): Promise<void> {
        await metaCall(this.fetchFn, `${this.base}/${phoneNumberId}/messages`, {
            token,
            form: {
                messaging_product: "whatsapp",
                status: "read",
                message_id: messageId,
            },
        });
    }
}

/** An https address on one of Meta's file hosts (lookaside.fbsbx.com and the like). */
export function metaMediaHost(url: string): boolean {
    try {
        const u = new URL(url);
        return (
            u.protocol === "https:" &&
            /(^|\.)(fbsbx\.com|facebook\.com|whatsapp\.net|fbcdn\.net)$/.test(
                u.hostname,
            )
        );
    } catch {
        return false;
    }
}
