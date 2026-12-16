import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authOptions, startPhoneSession } from "./server";

/**
 * The devices list without tokens, and signing a device out by id (LA-5),
 * on the real library with Saroh's own options, over HTTP.
 */

const ORIGIN = "https://accounts.saroh.in";
const BASE = "https://api.saroh.in";

function stack() {
    type Rows = Record<string, unknown>[];
    const db = {
        user: [] as Rows,
        session: [] as Rows,
        account: [] as Rows,
        verification: [] as Rows,
        rateLimit: [] as Rows,
    };
    const auth = betterAuth({
        ...authOptions(),
        baseURL: BASE,
        trustedOrigins: [ORIGIN],
        database: memoryAdapter(db),
        rateLimit: { enabled: false },
        logger: { disabled: true },
    });
    for (const id of ["u1", "u2"]) {
        db.user.push({
            id,
            email: `${id}@example.com`,
            name: id,
            emailVerified: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        });
    }
    const call = (path: string, cookie: string, body?: unknown) =>
        auth.handler(
            new Request(`${BASE}/api/auth${path}`, {
                method: body === undefined ? "GET" : "POST",
                headers: {
                    "content-type": "application/json",
                    origin: ORIGIN,
                    cookie,
                },
                ...(body === undefined ? {} : { body: JSON.stringify(body) }),
            }),
        );
    const signIn = async (userId: string) =>
        (
            await startPhoneSession(auth, {
                userId,
                headers: new Headers({ "user-agent": "test" }),
            })
        )
            .getSetCookie()
            .map((c) => c.split(";")[0])
            .join("; ");
    return { db, call, signIn };
}

describe("the devices list (LA-5)", () => {
    beforeEach(() => {
        vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-for-the-session-list");
        vi.stubEnv("BETTER_AUTH_URL", BASE);
    });

    it("lists every device with its id and no token", async () => {
        const s = stack();
        const here = await s.signIn("u1");
        await s.signIn("u1");
        const response = await s.call("/list-sessions", here);
        expect(response.status).toBe(200);
        const list = (await response.json()) as Record<string, unknown>[];
        expect(list).toHaveLength(2);
        for (const device of list) {
            expect(device.id).toEqual(expect.any(String));
            expect(device).not.toHaveProperty("token");
        }
        const raw = JSON.stringify(list);
        for (const row of s.db.session) {
            expect(raw).not.toContain(String(row.token));
        }
    });

    it("signs one of the person's own devices out by its id", async () => {
        const s = stack();
        const here = await s.signIn("u1");
        await s.signIn("u1");
        const other = s.db.session[1];
        const response = await s.call("/revoke-session-by-id", here, {
            id: other.id,
        });
        expect(response.status).toBe(200);
        expect(s.db.session.map((r) => r.id)).not.toContain(other.id);
        expect(s.db.session).toHaveLength(1);
    });

    it("never signs out another person's device", async () => {
        const s = stack();
        const here = await s.signIn("u1");
        await s.signIn("u2");
        const theirs = s.db.session[1];
        const response = await s.call("/revoke-session-by-id", here, {
            id: theirs.id,
        });
        expect(response.status).toBe(200);
        expect(s.db.session.map((r) => r.id)).toContain(theirs.id);
    });

    it("needs a session", async () => {
        const s = stack();
        await s.signIn("u1");
        const response = await s.call("/revoke-session-by-id", "", {
            id: s.db.session[0].id,
        });
        expect(response.status).toBe(401);
        expect(s.db.session).toHaveLength(1);
    });
});
