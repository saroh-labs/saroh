import type { CredentialCheck } from "../../../common/providers/provider-attention";
import type { RunMarks } from "../../../common/test-run";
import { isTestRun } from "../../../common/test-run";
import { declaredNodeEnv, env } from "../../../env";
import { CashfreeProvider } from "./cashfree.provider";
import type { ProviderCredentials } from "./provider.port";
import { RazorpayProvider } from "./razorpay.provider";

/**
 * The test-only switch that answers a Razorpay or Cashfree key check
 * without calling them: `PAYMENT_KEYS_FAKE=1` lets the browser-test stack
 * and the help shots walk the connect sheet past its first step (DEC-298)
 * with made-up test keys. Only the key check is faked; orders, refunds and
 * webhooks stay the real adapters'.
 *
 * Two locks, as `STRIPE_FAKE` has: the API refuses to boot with it under
 * NODE_ENV=production (`env.ts`), and it is honoured only in a test run
 * (`common/test-run.ts`).
 */
export function paymentKeysFakeAllowed(
    value: string | undefined,
    run: RunMarks,
): boolean {
    return value === "1" && isTestRun(run);
}

/** Whether this process answers Razorpay and Cashfree key checks itself. */
export function paymentKeysFakeOn(): boolean {
    return paymentKeysFakeAllowed(env.PAYMENT_KEYS_FAKE, {
        nodeEnvs: [declaredNodeEnv, env.NODE_ENV],
        ci: env.CI,
    });
}

/** Test keys only, so a live-looking key is never waved through. */
const answer = (testKey: boolean): Promise<CredentialCheck> =>
    Promise.resolve(testKey ? "ACCEPTED" : "REJECTED");

/** Razorpay whose key check takes any `rzp_test_` key id, with no network. */
export class KeyFakeRazorpayProvider extends RazorpayProvider {
    override verifyCredentials(
        credentials: ProviderCredentials,
    ): Promise<CredentialCheck> {
        return answer(credentials.keyId.startsWith("rzp_test_"));
    }
}

/** Cashfree whose key check takes any `TEST…` client id, with no network. */
export class KeyFakeCashfreeProvider extends CashfreeProvider {
    override verifyCredentials(
        credentials: ProviderCredentials,
    ): Promise<CredentialCheck> {
        return answer(credentials.keyId.startsWith("TEST"));
    }
}
