import { declaredNodeEnv, env } from "../../env";

/**
 * The two server secrets site sign-in needs (round-2 plan A, A2), read at
 * use, the way `PAYMENTS_ENC_KEY` is: the API boots without them, and the
 * sign-in routes are what fail when one is missing.
 *
 * - `SITE_RELAY_SECRET` signs the `x-saroh-relay` header saroh.app sends.
 * - `SITE_ACCOUNTS_CODE_SECRET` keys the HMACs of a code's destination and
 *   of the code itself.
 *
 * Development and test fall back to fixed, public values so a fresh clone
 * signs in with nothing set. That is an allowlist of environments
 * (`devops-environments-and-flags.md`), and of environments the process was
 * *told* it runs in: `NODE_ENV` must say `development` or `test` itself
 * (the dev scripts set it; Jest sets `test`). The schema's `development`
 * default does not count, so a production host with no `NODE_ENV` is not
 * mistaken for a laptop (review A-4). Anywhere else a missing secret
 * throws, and the request is a logged 500 rather than a site signing
 * relays with a value anyone can read here.
 */
const DEV_RELAY_SECRET =
    "saroh-dev-insecure-site-relay-secret-not-for-production";
const DEV_CODE_SECRET =
    "saroh-dev-insecure-site-code-secret-not-for-production";

/**
 * Whether the public fallbacks may stand in: under tests, or in development
 * on a local API only (`BETTER_AUTH_URL` on localhost or `*.localhost`). A
 * server reached by its real address never signs with them, whatever its
 * `NODE_ENV` says.
 */
export function devFallbackAllowed(
    nodeEnv: string | undefined = declaredNodeEnv,
    authUrl: string | undefined = env.BETTER_AUTH_URL,
): boolean {
    if (nodeEnv === "test") return true;
    if (nodeEnv !== "development" || !authUrl) return false;
    try {
        const host = new URL(authUrl).hostname;
        return (
            host === "localhost" ||
            host.endsWith(".localhost") ||
            host === "127.0.0.1"
        );
    } catch {
        return false;
    }
}

function resolve(value: string | undefined, name: string, dev: string): string {
    if (value) return value;
    if (devFallbackAllowed()) return dev;
    throw new Error(
        `${name} is not set. Site sign-in cannot run without it; see docs/architecture/ENVIRONMENT.md.`,
    );
}

export function siteRelaySecret(): string {
    return resolve(
        env.SITE_RELAY_SECRET,
        "SITE_RELAY_SECRET",
        DEV_RELAY_SECRET,
    );
}

export function siteCodeSecret(): string {
    return resolve(
        env.SITE_ACCOUNTS_CODE_SECRET,
        "SITE_ACCOUNTS_CODE_SECRET",
        DEV_CODE_SECRET,
    );
}
