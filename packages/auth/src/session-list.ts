import type { BetterAuthPlugin } from "better-auth";
import {
    APIError,
    createAuthEndpoint,
    createAuthMiddleware,
    sensitiveSessionMiddleware,
} from "better-auth/api";

/**
 * A person's signed-in devices without their tokens (LA-5). Better Auth's
 * `/list-sessions` answers every session's raw `token`, which is the
 * session itself: anything that reads the answer (a script on the page, a
 * log) could sign in as that device. The answer drops it, and a device is
 * signed out by its session id instead (`/revoke-session-by-id`), which is
 * all the accounts devices screen needs.
 */
export function sessionListWithoutTokens(): BetterAuthPlugin {
    return {
        id: "saroh-session-list",
        hooks: {
            after: [
                {
                    matcher: (ctx) => ctx.path === "/list-sessions",
                    handler: createAuthMiddleware(async (ctx) => {
                        const returned: unknown = ctx.context.returned;
                        if (!Array.isArray(returned)) return;
                        return ctx.json(
                            returned.map((s: Record<string, unknown>) => {
                                const { token: _token, ...rest } = s;
                                return rest;
                            }),
                        );
                    }),
                },
            ],
        },
        endpoints: {
            revokeSessionById: createAuthEndpoint(
                "/revoke-session-by-id",
                {
                    method: "POST",
                    use: [sensitiveSessionMiddleware],
                    requireHeaders: true,
                },
                async (ctx) => {
                    const id = (ctx.body as { id?: unknown } | undefined)?.id;
                    if (typeof id !== "string" || !id) {
                        // eslint-disable-next-line @typescript-eslint/only-throw-error -- APIError extends Error at runtime; see assertNotSoleOwner in server.ts
                        throw new APIError("BAD_REQUEST", {
                            message: "id is required",
                        });
                    }
                    const userId = ctx.context.session.user.id;
                    // Only the caller's own sessions are looked in: another
                    // person's id matches nothing and is answered the same.
                    const target = (
                        await ctx.context.internalAdapter.listSessions(userId)
                    ).find((s) => s.id === id);
                    if (target) {
                        await ctx.context.internalAdapter.deleteSession(
                            target.token,
                        );
                    }
                    return ctx.json({ status: true });
                },
            ),
        },
    };
}
