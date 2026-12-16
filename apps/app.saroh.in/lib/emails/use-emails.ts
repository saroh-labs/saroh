"use client";

import { showError, showSuccess } from "@saroh/ui/toast";
import {
    keepPreviousData,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useState } from "react";

import { runAction } from "@/lib/api/run-action";
import { useOrgId } from "@/lib/query/org";

import { resetEmail, sendEmailTest } from "./actions";
import {
    emailDetailRead,
    emailListRead,
    emailSenderRead,
    emailsKeys,
} from "./queries";

/** Emails › the list, for the open business (DEC-259). */
export function useEmailList() {
    return useQuery(emailListRead.options(useOrgId(), {}));
}

/** One email's messages and the look; nothing read without a key. */
export function useEmailDetail(key: string | null) {
    return useQuery({
        ...emailDetailRead.options(useOrgId(), { key: key ?? "" }),
        enabled: Boolean(key),
        // Stepping between emails keeps the last one up until the next lands.
        placeholderData: keepPreviousData,
    });
}

export function useEmailSender() {
    return useQuery(emailSenderRead.options(useOrgId(), {}));
}

/** After a save in Emails landed: every Emails read again. */
export function useEmailsSaved(): () => Promise<void> {
    const qc = useQueryClient();
    const orgId = useOrgId();
    return useCallback(
        () => qc.invalidateQueries({ queryKey: emailsKeys(orgId) }),
        [qc, orgId],
    );
}

/**
 * Send a test, or put Saroh's wording back, for one email. Without a
 * message key (a list row) the email's first message is the one: its
 * read is fetched first, from the cache when held.
 */
export function useEmailActions() {
    const qc = useQueryClient();
    const orgId = useOrgId();
    const saved = useEmailsSaved();
    const [busy, setBusy] = useState<string | null>(null);

    const firstMessage = useCallback(
        async (key: string) => {
            const detail = await qc
                .fetchQuery(emailDetailRead.options(orgId, { key }))
                .catch(() => null);
            return detail?.messages[0]?.key ?? null;
        },
        [qc, orgId],
    );

    const run = useCallback(
        async (
            what: "test" | "reset",
            key: string,
            message?: string,
        ): Promise<boolean> => {
            setBusy(`${what}:${key}`);
            try {
                const m = message ?? (await firstMessage(key));
                if (!m) {
                    showError("Couldn't read that email. Try again.");
                    return false;
                }
                const action = what === "test" ? sendEmailTest : resetEmail;
                const res = await runAction(() =>
                    action({ key, message: m }, orgId),
                );
                if (!res) return false;
                if (!res.ok) {
                    showError(res.error);
                    return false;
                }
                if (what === "test") {
                    showSuccess("Test sent to your email.");
                } else {
                    showSuccess("Saroh's wording is back.");
                    await saved();
                }
                return true;
            } finally {
                setBusy(null);
            }
        },
        [firstMessage, orgId, saved],
    );

    return {
        busy,
        sendTest: (key: string, message?: string) => run("test", key, message),
        reset: (key: string, message?: string) => run("reset", key, message),
    };
}
