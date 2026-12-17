"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { IntentLink } from "@saroh/ui/intent-link";
import { Notice } from "@saroh/ui/notice";
import { PageHeader } from "@saroh/ui/page-header";
import { Skeleton } from "@saroh/ui/skeleton";
import { Pencil } from "lucide-react";
import { usePathname } from "next/navigation";

import { editorHref } from "@/components/emails/email-row-menu";
import { ProviderSetupSheet } from "@/components/providers/connections/provider-setup-sheet";
import { allRows } from "@/lib/emails/list";
import {
    useEmailActions,
    useEmailList,
    useEmailSender,
} from "@/lib/emails/use-emails";

export const NO_SERVICE_NOTE =
    "Nothing reaches your customers until you connect an email service";

/** The email the header's buttons act on: the one open, else the list's first. */
export function headerEmailKey(
    pathname: string,
    firstKey: string | null,
): string | null {
    const open = /^\/emails\/([^/]+)$/.exec(pathname)?.[1];
    return open && open !== "look" && open !== "sender"
        ? decodeURIComponent(open)
        : firstKey;
}

/**
 * The area's header (EMV-E): "Emails", who they're from, and whether they
 * go out: "Sending through Resend" with a service connected, else the one
 * quiet note across the top, whose Connect opens the provider sheet in
 * place (read-first, no redirect). Send test and Open editor act on the
 * email open, else the first in the list.
 */
export function EmailsHeader() {
    const pathname = usePathname();
    const list = useEmailList();
    const sender = useEmailSender();
    const actions = useEmailActions();
    const data = list.data;
    const first = data ? (allRows(data.groups)[0]?.key ?? null) : null;
    const key = headerEmailKey(pathname, first);
    const from = sender.data;
    const connected = data?.provider.connected;

    return (
        <div className="flex flex-col gap-3">
            <PageHeader
                title="Emails"
                holdsData="description"
                description={
                    from ? (
                        [
                            "From",
                            from.fromName,
                            from.replyTo && `· ${from.replyTo}`,
                        ]
                            .filter(Boolean)
                            .join(" ")
                    ) : sender.isPending ? (
                        <Skeleton aria-hidden className="h-4 w-56" />
                    ) : undefined
                }
                badge={
                    connected ? (
                        <Badge variant="success">
                            {data.provider.name
                                ? `Sending through ${data.provider.name}`
                                : "Sending through your email service"}
                        </Badge>
                    ) : undefined
                }
                actions={
                    key ? (
                        <>
                            {data?.canChange ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    aria-busy={
                                        actions.busy === `test:${key}` ||
                                        undefined
                                    }
                                    disabled={actions.busy !== null}
                                    onClick={() => void actions.sendTest(key)}
                                >
                                    Send test
                                </Button>
                            ) : null}
                            <Button asChild variant="outline">
                                <IntentLink href={editorHref(key)}>
                                    <Pencil aria-hidden />
                                    Open editor
                                </IntentLink>
                            </Button>
                        </>
                    ) : undefined
                }
            />
            {data && !connected ? (
                <Notice
                    tone="warning"
                    action={
                        data.canChange ? (
                            <ProviderSetupSheet
                                kind="messaging"
                                label="Email service"
                                trigger="Connect"
                                urgent={false}
                                channel="EMAIL"
                                connected={[]}
                            />
                        ) : null
                    }
                >
                    {NO_SERVICE_NOTE}
                </Notice>
            ) : null}
        </div>
    );
}
