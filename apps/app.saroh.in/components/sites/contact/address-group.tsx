"use client";

import { Button } from "@saroh/ui/button";
import { showError } from "@saroh/ui/toast";
import { useState } from "react";

import { WebAddressDialog } from "@/components/organizations/web-address/web-address-dialog";
import { QrButton } from "@/components/qr/link-qr/qr-button";
import { useBusinessZone } from "@/components/shared/dates/business-zone";
import { CopyValue } from "@/components/sites/search-tracking/parts";
import { useSettingsSaved } from "@/components/sites/settings/settings-saved";
import { runAction } from "@/lib/api/run-action";
import type { WebAddressView } from "@/lib/organizations/web-address";
import { readWebAddressAction } from "@/lib/organizations/web-address-actions";
import type { SiteAddress } from "@/lib/sites/share-links";
import { Absent, Group, Row, Section } from "@saroh/ui/settings-rows";

/**
 * "rye.saroh.app" with a break opportunity after each dot and hyphen, so a
 * long address wraps at its parts on a phone, never mid-word.
 */
export function breakable(host: string): React.ReactNode[] {
    return host
        .split(/(?<=[.-])/)
        .flatMap((part, i) => (i === 0 ? [part] : [<wbr key={i} />, part]));
}

/**
 * Change, in place (owner, 9 Dec 2026): Settings › Business's own dialog
 * opened here, as the Turn on sheet opens it (`FixedWebAddress`). The
 * address is read when Change is pressed; changed, the site's reads (this
 * row, the site header) are read again.
 */
function ChangeAddress({ onChanged }: { onChanged?: () => void }) {
    const zone = useBusinessZone();
    const { saved } = useSettingsSaved();
    const [view, setView] = useState<WebAddressView | null>(null);
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);

    async function start() {
        const read = await runAction(() => readWebAddressAction(), { setBusy });
        if (!read) return;
        if (!read.ok) {
            showError("Couldn't read your web address. Try again.");
            return;
        }
        setView(read.data);
        setOpen(true);
    }

    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="sm"
                data-change-address=""
                disabled={busy}
                onClick={() => void start()}
            >
                Change
            </Button>
            {view ? (
                <WebAddressDialog
                    open={open}
                    onOpenChange={setOpen}
                    view={view}
                    zone={zone}
                    onChanged={() => {
                        void saved();
                        onChanged?.();
                    }}
                />
            ) : null}
        </>
    );
}

/**
 * Address: the web address once, with Copy, its QR code, View while live,
 * and Change where the owner may change it (`WEB_ADDRESS_CHANGE`, the
 * API's `canChange`), which opens Settings › Business's dialog here. Then
 * the business's own domain (`domain` is `CustomDomain`, or nothing for a
 * role that can't read it). Both apply as soon as they are saved.
 *
 * The header above already says whether the site is published, so the old
 * "Site status" card and its second copy of the address are gone.
 */
export function AddressGroup({
    address,
    live,
    canChangeAddress,
    domain,
    siteId,
    onAddressChanged,
    children,
}: {
    /** The site, for its QR code; without it the QR button is left out. */
    siteId?: string;
    address: SiteAddress | null;
    live: boolean;
    canChangeAddress: boolean;
    /** For a caller that holds the address itself (the editor's sheet). */
    onAddressChanged?: () => void;
    domain?: React.ReactNode;
    /** More of the group under the domain ("Use my own website"). */
    children?: React.ReactNode;
}) {
    return (
        <Group id="address" title="Web address">
            <Section>
                <Row
                    label="Web address"
                    inline
                    action={
                        address ? (
                            <div className="flex flex-wrap gap-2">
                                <CopyValue
                                    value={`https://${address.platformHost}`}
                                    label="Web address"
                                />
                                {siteId ? (
                                    <QrButton
                                        variant="ghost"
                                        link={{
                                            mode: "saved",
                                            kind: "SITE",
                                            siteId,
                                            url: `https://${address.platformHost}`,
                                            what: "your website",
                                            from: "Website settings",
                                        }}
                                    />
                                ) : null}
                                {live ? (
                                    <Button variant="outline" size="sm" asChild>
                                        <a
                                            href={address.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            View
                                        </a>
                                    </Button>
                                ) : null}
                                {canChangeAddress ? (
                                    <ChangeAddress
                                        onChanged={onAddressChanged}
                                    />
                                ) : null}
                            </div>
                        ) : undefined
                    }
                >
                    {address ? (
                        // One line where it fits; on a phone it may break,
                        // and then only at a dot or a hyphen.
                        <span
                            data-web-address
                            className="font-mono [overflow-wrap:anywhere]"
                        >
                            {breakable(address.platformHost)}
                        </span>
                    ) : (
                        <Absent>None yet</Absent>
                    )}
                </Row>
            </Section>
            {domain ? (
                <Section
                    title="Your own domain"
                    description="Point a domain you own at this site. Visitors see no change until it's verified."
                >
                    {domain}
                </Section>
            ) : null}
            {children}
        </Group>
    );
}
