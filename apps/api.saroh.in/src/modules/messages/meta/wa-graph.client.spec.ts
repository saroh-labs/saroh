import { ServiceUnavailableException } from "@nestjs/common";

import { SocialMetaError } from "../../social/meta/social-meta.port";
import { FIELD_HANDLERS } from "../webhook/fields";
import { metaMediaHost, WaGraphClient } from "./wa-graph.client";

/** A fetch that answers each call with the next body, and keeps what was asked. */
function fakeFetch(...answers: { status?: number; body: unknown }[]) {
    const calls: { url: string; init: RequestInit }[] = [];
    const fn = ((url: string, init: RequestInit) => {
        calls.push({ url, init });
        const a = answers.shift() ?? { body: {} };
        return Promise.resolve(
            new Response(JSON.stringify(a.body), { status: a.status ?? 200 }),
        );
    }) as unknown as typeof fetch;
    return { fn, calls };
}

const BASE = "https://graph.test/v27.0";

describe("WaGraphClient (DEC-306)", () => {
    it("sends text as WhatsApp's form, the token in the header, and returns the wamid", async () => {
        const f = fakeFetch({ body: { messages: [{ id: "wamid.1" }] } });
        const c = new WaGraphClient(null, BASE, f.fn);
        await expect(
            c.sendText("pn1", "tok", {
                to: "919000000000",
                body: "Hi",
                replyTo: "wamid.0",
            }),
        ).resolves.toEqual({ messageId: "wamid.1" });
        const { url, init } = f.calls[0];
        expect(url).toBe(`${BASE}/pn1/messages`);
        expect(init.method).toBe("POST");
        expect((init.headers as Record<string, string>).Authorization).toBe(
            "Bearer tok",
        );
        const form = new URLSearchParams(String(init.body));
        expect(form.get("messaging_product")).toBe("whatsapp");
        expect(form.get("type")).toBe("text");
        expect(JSON.parse(form.get("text")!)).toEqual({
            body: "Hi",
            preview_url: false,
        });
        expect(JSON.parse(form.get("context")!)).toEqual({
            message_id: "wamid.0",
        });
    });

    it("keeps Meta's numeric codes only when it refuses", async () => {
        const f = fakeFetch({
            status: 400,
            body: { error: { code: 131047, message: "words with a number" } },
        });
        const c = new WaGraphClient(null, BASE, f.fn);
        const err = await c
            .sendTemplate("pn1", "tok", { to: "1", name: "t", language: "en" })
            .catch((e: unknown) => e);
        expect(err).toBeInstanceOf(SocialMetaError);
        expect((err as SocialMetaError).detail).toBe("400:131047");
    });

    it("reads templates and the next page's cursor", async () => {
        const f = fakeFetch({
            body: {
                data: [
                    {
                        id: "t1",
                        name: "order_ready",
                        language: "en",
                        category: "UTILITY",
                        status: "APPROVED",
                        quality_score: { score: "GREEN" },
                        components: [{ type: "BODY" }],
                    },
                ],
                paging: { cursors: { after: "c2" }, next: "https://x" },
            },
        });
        const r = await new WaGraphClient(null, BASE, f.fn).listTemplates(
            "waba",
            "tok",
        );
        expect(r.next).toBe("c2");
        expect(r.templates[0]).toMatchObject({
            name: "order_ready",
            quality: "GREEN",
            rejectedReason: null,
        });
    });

    it("marks a message read with WhatsApp's read status", async () => {
        const f = fakeFetch({ body: { success: true } });
        await new WaGraphClient(null, BASE, f.fn).markRead(
            "pn1",
            "tok",
            "wamid.9",
        );
        const form = new URLSearchParams(String(f.calls[0].init.body));
        expect(f.calls[0].url).toBe(`${BASE}/pn1/messages`);
        expect(form.get("status")).toBe("read");
        expect(form.get("message_id")).toBe("wamid.9");
    });

    it("sends the token for a file only to Meta's own https hosts", async () => {
        expect(metaMediaHost("https://lookaside.fbsbx.com/whatsapp/x")).toBe(
            true,
        );
        expect(metaMediaHost("http://lookaside.fbsbx.com/x")).toBe(false);
        expect(metaMediaHost("https://evil.example.com/fbsbx.com")).toBe(false);
        expect(metaMediaHost("https://fbsbx.com.example.com/")).toBe(false);
        const f = fakeFetch();
        await expect(
            new WaGraphClient(null, BASE, f.fn).fetchMedia(
                "https://example.com/x",
                "tok",
            ),
        ).rejects.toThrow();
        expect(f.calls).toHaveLength(0);
    });

    it("never follows a redirect off Meta's file host with the token", async () => {
        const f = fakeFetch({ body: "file" });
        await new WaGraphClient(null, BASE, f.fn).fetchMedia(
            "https://lookaside.fbsbx.com/whatsapp/x",
            "tok",
        );
        expect(f.calls[0].init.redirect).toBe("error");
    });

    it("refuses the code exchange with a 503 while Embedded Signup isn't set up", async () => {
        await expect(
            new WaGraphClient(null, BASE).exchangeCode("c"),
        ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
});

describe("webhook fields", () => {
    it("has an entry for every field Saroh's app subscribes to", () => {
        expect(Object.keys(FIELD_HANDLERS)).toHaveLength(14);
        expect(FIELD_HANDLERS.messages).toBeDefined();
    });
});
