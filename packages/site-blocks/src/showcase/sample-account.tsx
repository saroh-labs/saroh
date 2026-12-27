"use client";

import { AccountEntry } from "../account/account-entry";
import type { SignInApi } from "../account/api";

/** A render signs nobody in: the sheet opens and every code is refused. */
const NO_API: SignInApi = {
    requestCode: () =>
        Promise.resolve({ ok: false, reason: "wait", retryAfterSeconds: 60 }),
    verifyCode: () => Promise.resolve({ ok: false, reason: "invalid" }),
};

/**
 * The header's account entry in a template render: the site's own
 * (`AccountEntry`), signed out or as the sample member, so a render's
 * header shows what a live site's does and a capture compares fairly.
 */
export function SampleAccountEntry({
    businessName,
    signedIn,
}: {
    businessName: string;
    signedIn: boolean;
}) {
    return (
        <AccountEntry
            customer={
                signedIn
                    ? { name: "Sample Member", email: "member@example.com" }
                    : null
            }
            businessName={businessName}
            api={NO_API}
            loadOptions={() => Promise.resolve(null)}
        />
    );
}
