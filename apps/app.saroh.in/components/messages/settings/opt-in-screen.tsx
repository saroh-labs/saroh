"use client";

import { Button } from "@saroh/ui/button";
import { CopyButton } from "@saroh/ui/copy-button";
import { EmptyState, FailedState } from "@saroh/ui/data-state";
import { IntentLink } from "@saroh/ui/intent-link";
import { QR_TILE_FILL, qrArt, qrFileName, qrSvg } from "@saroh/ui/lib/qr-art";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { QrArt } from "@saroh/ui/qr-art";
import { showError } from "@saroh/ui/toast";
import { useMemo, useState } from "react";

import { downloadQr } from "@/components/qr/link-qr/qr-download";
import { PageLoading } from "@/components/shared/page/page-loading";
import type { OptIn } from "@/lib/messages-settings/queries";
import { useOptIn } from "@/lib/messages/use-messages-settings";

import { SettingsHead } from "./settings-head";

const HEAD = {
    title: "Opt-in and QR",
    description: "Ways customers say yes to your WhatsApp messages.",
};

/** Where the link and the code do their work (WA6). */
const WHERE: { title: string; text: string }[] = [
    {
        title: "On your website",
        text: 'Booking and checkout show "Send me updates on WhatsApp" while your number is connected. Nothing to set up.',
    },
    {
        title: "At the counter",
        text: "Print the code. Customers scan it, a chat opens with a message already typed, and they say yes by sending it.",
    },
    {
        title: "Everywhere else",
        text: "Put the chat link in your Instagram bio, your Google profile, posters and receipts.",
    },
];

/**
 * Messages › Opt-in and QR (DEC-306, WA6): the business's WhatsApp chat
 * link, its QR code to print, and where to put them. Needs a connected
 * number: without one it says to connect WhatsApp first.
 */
export function OptInScreen() {
    const optIn = useOptIn();
    if (optIn.data) {
        return (
            <div className="flex max-w-3xl flex-col gap-4">
                <SettingsHead {...HEAD} />
                {optIn.data.connected && optIn.data.link ? (
                    <OptInReady link={optIn.data.link} optIn={optIn.data} />
                ) : (
                    <EmptyState
                        data-ph-unmask=""
                        title="Connect WhatsApp first"
                        description="Your chat link and QR code are made from your business's WhatsApp number."
                        action={
                            <Button asChild>
                                <IntentLink href="/messages/channels/whatsapp">
                                    Connect WhatsApp
                                </IntentLink>
                            </Button>
                        }
                    />
                )}
            </div>
        );
    }
    if (optIn.isError) {
        return (
            <FailedState
                data-ph-unmask=""
                size="panel"
                title={couldntLoad("your chat link")}
                onRetry={() => void optIn.refetch()}
                retrying={optIn.isFetching}
            />
        );
    }
    return (
        <PageLoading
            shape="form"
            width="full"
            bare
            rows={3}
            label="Loading your chat link"
        />
    );
}

function OptInReady({ link, optIn }: { link: string; optIn: OptIn }) {
    const art = useMemo(() => qrArt(link), [link]);
    const [busy, setBusy] = useState(false);

    async function download() {
        if (busy) return;
        setBusy(true);
        try {
            await downloadQr(
                {
                    name: qrFileName("whatsapp", "opt-in"),
                    svg: qrSvg(art, { color: QR_TILE_FILL }),
                },
                "png",
            );
        } catch {
            showError("Couldn't make the file. Try again.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <section className="grid min-w-0 gap-5 rounded-lg border border-border bg-card p-4 sm:grid-cols-[200px_minmax(0,1fr)]">
                <QrArt
                    art={art}
                    color={QR_TILE_FILL}
                    aria-label={`QR code that opens a WhatsApp chat with ${optIn.number ?? "your business"}`}
                    className="w-full max-w-[200px] rounded-md"
                />
                <div className="flex min-w-0 flex-col gap-3">
                    <div>
                        <h3
                            data-ph-unmask=""
                            className="text-[15px] font-semibold"
                        >
                            Your chat link
                        </h3>
                        <p className="text-sm text-muted-foreground">
                            Opens WhatsApp with “{optIn.text}” typed, to{" "}
                            {optIn.number}.
                        </p>
                    </div>
                    <p
                        data-ph-block=""
                        className="break-all rounded-md bg-muted px-3 py-2 font-mono text-[13px]"
                    >
                        {link}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <CopyButton value={link} />
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            aria-busy={busy || undefined}
                            onClick={() => void download()}
                        >
                            {busy ? "Making the file…" : "Download QR code"}
                        </Button>
                    </div>
                </div>
            </section>
            <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
                <h3 data-ph-unmask="" className="text-[15px] font-semibold">
                    Where to put it
                </h3>
                <ul className="flex flex-col gap-3">
                    {WHERE.map((w) => (
                        <li key={w.title} className="text-sm">
                            <span className="font-semibold">{w.title}</span>
                            <span className="block text-muted-foreground">
                                {w.text}
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
}
