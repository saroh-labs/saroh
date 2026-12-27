"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { IntentLink } from "@saroh/ui/intent-link";
import { Notice } from "@saroh/ui/notice";
import { PageHeader } from "@saroh/ui/page-header";
import { Skeleton } from "@saroh/ui/skeleton";
import { Pencil } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { editorHref } from "@/components/emails/email-row-menu";
import { SendTestDialog } from "@/components/emails/send-test-dialog";
import { ProviderSetupSheet } from "@/components/providers/connections/provider-setup-sheet";
import { allRows } from "@/lib/emails/list";
import {
    useEmailActions,
    useEmailList,
    useEmailSender,
} from "@/lib/emails/use-emails";
import { commsProviderName } from "@/lib/providers/rows";

export const NO_SERVICE_NOTE =
    "These emails reach your customers once you connect an email service. Saroh still sends their sign-in codes.";

/** Connect, opening the email service sheet in place (read-first, no redirect). */
export function ConnectEmailService() {
    return (
        <ProviderSetupSheet
            kind="messaging"
            label="Email service"
            trigger="Connect"
            urgent={false}
            channel="EMAIL"
            connected={[]}
        />
    );
}

/** The email the header's buttons act on: the one open, else the list's first. */
export function headerEmailKey(
    pathname: string,
    firstKey: string | null,
): string | null {
    const open = /^\/emails\/([^/]+)$/.exec(pathname)?.[1];
    return open && !["look", "sender", "overview"].includes(open)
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
    const [testing, setTesting] = useState(false);
    const data = list.data;
    // Open editor lands on an email whose words can change, never a look-only one.
    const rows = data ? allRows(data.groups) : [];
    const first = (rows.find((r) => r.editable) ?? rows.at(0))?.key ?? null;
    const key = headerEmailKey(pathname, first);
    const from = sender.data;
    const connected = data?.provider.connected;

    return (
        <div className="flex flex-col">
            <PageHeader
                title="Emails"
                className="max-[759px]:mb-4"
                // EMV-E: who they're from and whether they go, on the title's
                // line at the desk; a phone keeps the status alone.
                badge={
                    <>
                        {from ? (
                            <span
                                data-ph-mask=""
                                className="text-[13.5px] text-muted-foreground max-[759px]:hidden"
                            >
                                {[
                                    "From",
                                    from.fromName,
                                    from.fromAddress && `· ${from.fromAddress}`,
                                ]
                                    .filter(Boolean)
                                    .join(" ")}
                            </span>
                        ) : sender.isPending ? (
                            <Skeleton
                                aria-hidden
                                className="h-4 w-56 max-[759px]:hidden"
                            />
                        ) : null}
                        {connected ? (
                            <Badge variant="success" dot>
                                {data.provider.key
                                    ? `Sending through ${commsProviderName(data.provider.key)}`
                                    : "Sending through your email service"}
                            </Badge>
                        ) : null}
                    </>
                }
                actions={
                    key ? (
                        <>
                            {data?.canChange && first ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="max-[759px]:hidden"
                                    aria-busy={
                                        actions.busy === `test:${key}` ||
                                        undefined
                                    }
                                    disabled={actions.busy !== null}
                                    onClick={() => setTesting(true)}
                                >
                                    Send test
                                </Button>
                            ) : null}
                            {data?.canChange && first ? (
                                <SendTestDialog
                                    open={testing}
                                    onOpenChange={setTesting}
                                    onSend={(to) =>
                                        actions.sendTest(key, undefined, to)
                                    }
                                />
                            ) : null}
                            <Button
                                asChild
                                variant="outline"
                                className="max-[759px]:hidden"
                            >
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
                    className="-mt-4 mb-8"
                    tone="warning"
                    action={data.canChange ? <ConnectEmailService /> : null}
                >
                    {NO_SERVICE_NOTE}
                </Notice>
            ) : null}
        </div>
    );
}
