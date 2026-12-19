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
import { rowMessages } from "./preview";
import {
    emailDetailRead,
    emailListRead,
    emailOverviewRead,
    emailSenderRead,
    emailSendsRead,
    emailStopsRead,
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

/** One page of an email's recent sends; `cursor` names the page. */
export function useEmailSends(key: string, cursor?: string) {
    return useQuery(
        emailSendsRead.options(useOrgId(), {
            key,
            ...(cursor ? { cursor } : {}),
        }),
    );
}

/** Who stopped one email; read only when someone has. */
export function useEmailStops(key: string, enabled: boolean) {
    return useQuery({
        ...emailStopsRead.options(useOrgId(), { key }),
        enabled,
    });
}

export function useEmailOverview() {
    return useQuery(emailOverviewRead.options(useOrgId(), {}));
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
 * message key (a list row) the row's own are found (`rowMessages`): its
 * read is fetched first, from the cache when held.
 */
export function useEmailActions() {
    const qc = useQueryClient();
    const orgId = useOrgId();
    const saved = useEmailsSaved();
    const [busy, setBusy] = useState<string | null>(null);

    const rowTargets = useCallback(
        async (key: string, what: "test" | "reset") => {
            const detail = await qc
                .fetchQuery(emailDetailRead.options(orgId, { key }))
                .catch(() => null);
            return detail ? rowMessages(detail, what) : [];
        },
        [qc, orgId],
    );

    const run = useCallback(
        async (
            what: "test" | "reset",
            key: string,
            message?: string,
            memberUserId?: string,
        ): Promise<boolean> => {
            setBusy(`${what}:${key}`);
            try {
                const targets = message
                    ? [message]
                    : await rowTargets(key, what);
                if (targets.length === 0) {
                    showError("Couldn't read that email. Try again.");
                    return false;
                }
                let sentTo: string | null = null;
                for (const m of targets) {
                    const res = await runAction(() =>
                        what === "test"
                            ? sendEmailTest(
                                  { key, message: m, memberUserId },
                                  orgId,
                              )
                            : resetEmail({ key, message: m }, orgId),
                    );
                    if (!res) return false;
                    if (!res.ok) {
                        showError(res.error);
                        if (what === "reset") await saved();
                        return false;
                    }
                    const data = res.data as { sentTo?: string } | undefined;
                    sentTo = data?.sentTo ?? null;
                }
                if (what === "test") {
                    showSuccess(
                        sentTo ? `Test sent to ${sentTo}` : "Test sent.",
                    );
                } else {
                    showSuccess("Saroh's wording is back.");
                    await saved();
                }
                return true;
            } finally {
                setBusy(null);
            }
        },
        [rowTargets, orgId, saved],
    );

    return {
        busy,
        sendTest: (key: string, message?: string, memberUserId?: string) =>
            run("test", key, message, memberUserId),
        reset: (key: string, message?: string) => run("reset", key, message),
    };
}
