import type { RequestHandler } from "express";
import { text } from "express";

/** Where Better Auth is mounted (`AuthModule` in `app.module.ts`). */
export const AUTH_PATH = "/api/auth";

/**
 * The most a Better Auth route may send: the API parser's own default.
 * Its bodies are small JSON or form posts (an email and a password, a
 * code, an OAuth token exchange, an AI app's registration); none carries
 * an image or a file.
 */
export const AUTH_BODY_LIMIT = "100kb";

/**
 * Reads a Better Auth request's body under the limit, as text, before its
 * handler runs. The handler had no limit of its own: it read a body of any
 * size whole, sent chunked or not, before it looked at it (L5-1). A body
 * past the limit is the same 413 every other route gives. The handler takes
 * a body already read from `req.body` and passes the text on as it came. A
 * compressed body is refused (415): no client of these routes sends one.
 */
export function authBody(): RequestHandler {
    return text({ type: () => true, limit: AUTH_BODY_LIMIT, inflate: false });
}
