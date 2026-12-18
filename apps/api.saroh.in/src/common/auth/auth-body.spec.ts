import type { IncomingMessage, ServerResponse } from "node:http";
import { request } from "node:http";

import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";

import { AllExceptionsFilter } from "../filters/all-exceptions.filter";
import { AUTH_PATH, authBody } from "./auth-body";

// L5-1: Better Auth read a sign-in body of any size whole.
describe("authBody", () => {
    let app: INestApplication;
    let port: number;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({}).compile();
        app = moduleRef.createNestApplication({
            logger: false,
            // As main.ts starts it.
            bodyParser: false,
        });
        app.use(AUTH_PATH, authBody());
        // What Better Auth's handler is given: the stream, and `req.body`.
        app.use(AUTH_PATH, (req: IncomingMessage, res: ServerResponse) => {
            res.setHeader("content-type", "application/json");
            res.end(
                JSON.stringify({
                    ended: req.readableEnded,
                    body: (req as { body?: unknown }).body,
                }),
            );
        });
        app.useGlobalFilters(new AllExceptionsFilter());
        await app.listen(0, "127.0.0.1");
        port = Number(new URL(await app.getUrl()).port);
    });
    afterAll(() => app.close());

    /** POSTs `body`; with no length given, node sends it chunked. */
    function post(
        body: string,
        headers: Record<string, string | number> = {},
    ): Promise<{ status: number; text: string }> {
        return new Promise((resolve, reject) => {
            const req = request(
                {
                    host: "127.0.0.1",
                    port,
                    path: `${AUTH_PATH}/sign-in/email`,
                    method: "POST",
                    headers: { "content-type": "application/json", ...headers },
                },
                (res) => {
                    let text = "";
                    res.on("data", (chunk) => (text += String(chunk)));
                    res.on("end", () =>
                        resolve({ status: res.statusCode ?? 0, text }),
                    );
                },
            );
            req.on("error", reject);
            req.end(body);
        });
    }

    const signIn = JSON.stringify({
        email: "ana@example.com",
        password: "long enough é",
    });
    const big = JSON.stringify({ email: "x".repeat(200_000) });

    it("hands an ordinary body on, read and unchanged", async () => {
        const res = await post(signIn, {
            "content-length": Buffer.byteLength(signIn),
        });
        expect(res.status).toBe(200);
        expect(JSON.parse(res.text)).toEqual({ ended: true, body: signIn });
    });

    it("hands a form post on as it came (an OAuth callback)", async () => {
        const res = await post("code=abc&state=xyz", {
            "content-type": "application/x-www-form-urlencoded",
        });
        expect(JSON.parse(res.text).body).toBe("code=abc&state=xyz");
    });

    it("answers a body past the limit 413 by its Content-Length", async () => {
        const res = await post(big, {
            "content-length": Buffer.byteLength(big),
        });
        expect(res.status).toBe(413);
        expect(JSON.parse(res.text).error.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("answers a chunked body that grows past the limit 413", async () => {
        const res = await post(big);
        expect(res.status).toBe(413);
        expect(JSON.parse(res.text).error.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("refuses a compressed body: 415, not a 500", async () => {
        const res = await post("not gzip", { "content-encoding": "gzip" });
        expect(res.status).toBe(415);
    });
});
