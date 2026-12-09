"use client";

import { Button } from "@saroh/ui/button";
import { IntentLink } from "@saroh/ui/intent-link";
import { Absent, Group, Row, Section } from "@saroh/ui/settings-rows";
import { showSuccess } from "@saroh/ui/toast";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { reportFailure } from "@/components/billing/plan-refusal";
import { BusinessLogoSheet } from "@/components/organizations/logo/business-logo-sheet";
import { runAction } from "@/lib/api/run-action";
import { saveBusinessLogoInPlace } from "@/lib/organizations/settings-actions";
import type { OrganizationSettings } from "@/lib/organizations/settings-service";
import { settingsKeys } from "@/lib/settings/queries";
import { updateSiteStyle } from "@/lib/sites/actions";
import type { SiteDetail } from "@/lib/sites/service";
import type { SiteStyle } from "@/lib/sites/style";
import { styleChoiceRules } from "@/lib/sites/style-access";
import type { SiteSave } from "@/lib/sites/use-sites";

import { SiteColoursCard } from "./site-colours-card";

const CHANGE_LOGO_ID = "site-look-change-logo";

/**
 * Website › Look and colours (owner, 9 Dec 2026: an option does its job on
 * its screen): the site's palette with Change in place, and the business's
 * logo in its own sheet. Fonts, your own colours and the rest of the look
 * stay in the editor, one link away.
 *
 * A palette kept here is saved to the draft, as the editor saves it:
 * customers see it after the next publish. The logo is the business's and
 * applies as soon as it is saved.
 */
export function SiteLook({
    site,
    business,
    save,
}: {
    site: SiteDetail;
    /** The business's settings, for whoever may change them; else null. */
    business: OrganizationSettings | null;
    save: SiteSave;
}) {
    const qc = useQueryClient();
    // The palette kept, until the site's read says it too.
    const [kept, setKept] = useState<SiteStyle | null>(null);
    const [saving, setSaving] = useState(false);
    // Counts openings, so each is a fresh draft; 0 is closed.
    const [opened, setOpened] = useState(0);
    const [open, setOpen] = useState(false);
    const logo = business
        ? (business.logo?.url ?? null)
        : (site.icon?.businessLogoUrl ?? null);

    async function keep(next: SiteStyle) {
        setKept(next);
        const res = await runAction(
            () => updateSiteStyle(site.id, next, save.orgId),
            { setBusy: setSaving },
        );
        if (res?.ok) {
            showSuccess("Colours saved. Publish to make them public.");
            await save.saved();
        } else if (res) {
            reportFailure(res);
        }
        setKept(null);
    }

    return (
        <div className="flex max-w-[720px] flex-col gap-8">
            <Group id="colours" title="Colours">
                <Section
                    title="Colours"
                    description="The palette every page of your site wears."
                >
                    <div className="grid gap-3 p-4">
                        <div className="-mx-2 -mt-2 max-w-md">
                            <SiteColoursCard
                                style={kept ?? site.style}
                                options={site.styleOptions}
                                rules={styleChoiceRules(
                                    site.styleAccess,
                                    site.style,
                                    site.styleOptions,
                                    site.liveLook ?? null,
                                )}
                                readOnly={!site.can.edit || saving}
                                onChange={(next) => void keep(next)}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <Button asChild variant="outline" size="sm">
                                <IntentLink href={`/sites/${site.id}`}>
                                    Open editor
                                </IntentLink>
                            </Button>
                            <p className="text-sm text-muted-foreground">
                                Fonts, your own colours and the rest of the look
                                are in the editor.
                            </p>
                        </div>
                    </div>
                </Section>
            </Group>
            <Group id="logo" title="Logo">
                <Section>
                    <Row
                        label="Logo"
                        action={
                            business ? (
                                <Button
                                    id={CHANGE_LOGO_ID}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    aria-haspopup="dialog"
                                    onClick={() => {
                                        setOpened((n) => n + 1);
                                        setOpen(true);
                                    }}
                                >
                                    {logo ? "Change" : "Add logo"}
                                </Button>
                            ) : undefined
                        }
                    >
                        {logo ? (
                            <span className="flex items-center gap-2.5">
                                {/* eslint-disable-next-line @next/next/no-img-element -- a tenant's own image, outside next/image's allowlist */}
                                <img
                                    src={logo}
                                    alt="Business logo"
                                    className="size-9 flex-none rounded-lg border border-border bg-white object-cover"
                                />
                                <span data-ph-unmask="">
                                    Your business&apos;s logo
                                </span>
                            </span>
                        ) : (
                            <Absent>No logo yet</Absent>
                        )}
                    </Row>
                </Section>
            </Group>
            {business && opened > 0 ? (
                <BusinessLogoSheet
                    key={opened}
                    settings={business}
                    open={open}
                    returnTo={CHANGE_LOGO_ID}
                    // This screen stays drawn: nothing is revalidated.
                    save={saveBusinessLogoInPlace}
                    onClose={() => setOpen(false)}
                    onSaved={(_next, said) => {
                        showSuccess(said);
                        // The site's reads hold the logo; Settings › Business
                        // reads it again when next opened.
                        void save.saved();
                        void qc.invalidateQueries({
                            queryKey: settingsKeys(save.orgId),
                            refetchType: "none",
                        });
                    }}
                />
            ) : null}
        </div>
    );
}
