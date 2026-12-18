"use client";

import { Button } from "@saroh/ui/button";
import { FormSheet } from "@saroh/ui/form-sheet";
import { Label } from "@saroh/ui/label";
import { Notice } from "@saroh/ui/notice";
import { Row, Section } from "@saroh/ui/settings-rows";
import { Switch } from "@saroh/ui/switch";
import { showError, showSuccess } from "@saroh/ui/toast";
import { useId, useState, useTransition } from "react";

import { runAction } from "@/lib/api/run-action";
import { setUsesOwnWebsite } from "@/lib/sites/actions";

import type { ChoiceSheetProps } from "./settings-saved";
import { useSettingsSaved } from "./settings-saved";
import { NOTE, useSheetControl } from "./settings-sheet";

const EDIT_ID = "settings-own-website-edit";

export const OWN_WEBSITE_ON =
    "On. This site isn't shown anywhere. Your own website reads from Saroh.";
export const OWN_WEBSITE_OFF = "Off. This site shows at your web address.";

/**
 * Whether the row shows: only where the business has the storefront API
 * (`ownWebsiteOffered`), or where it is already on so it can be turned off.
 */
export function showsOwnWebsiteRow(site: {
    usesOwnWebsite?: boolean;
    ownWebsiteOffered?: boolean;
}): boolean {
    return site.usesOwnWebsite === true || site.ownWebsiteOffered === true;
}

/** The address group's site, address and "View while live": a published site is not shown while the business uses its own website. */
export function addressOf<A>(
    site: { id: string; usesOwnWebsite?: boolean },
    address: A,
    live: boolean,
) {
    return {
        siteId: site.id,
        address,
        live: live && site.usesOwnWebsite !== true,
    };
}

/**
 * "Use my own website" (DEC-296 B), on the site's settings. A business
 * setting, not draft state: it applies as soon as it is saved.
 *
 * Read first (owner, 10 Oct): the row says whether it is on, and Change
 * opens a sheet with the switch; turning it on says what happens before
 * Save. Owner and Admin (`org:update`) change it; anyone else reads it.
 * A failed save keeps what was there and says why.
 */
export function OwnWebsiteRow({
    on: savedOn,
    canChange,
}: {
    on: boolean;
    canChange: boolean;
}) {
    const { saved, orgId } = useSettingsSaved();
    const [pending, startTransition] = useTransition();
    const { open, opened, show, close } = useSheetControl();
    // What the row says: the site's own, then the save as it lands.
    const [on, setOn] = useState(savedOn);

    function save(next: boolean) {
        startTransition(async () => {
            const res = await runAction(() => setUsesOwnWebsite(next, orgId));
            if (!res) return;
            if (!res.ok) {
                showError(res.error);
                return;
            }
            setOn(next);
            close();
            await saved();
            showSuccess(
                next
                    ? "This site is off. Your own website keeps reading from Saroh."
                    : "This site shows at your web address again.",
            );
        });
    }

    return (
        <Section
            title="Your own website"
            description="For a business whose website is built elsewhere and reads from Saroh."
        >
            <Row
                label="Use my own website"
                action={
                    canChange ? (
                        <Button
                            id={EDIT_ID}
                            size="sm"
                            variant="outline"
                            disabled={pending}
                            aria-haspopup="dialog"
                            aria-label="Change whether you use your own website"
                            onClick={show}
                        >
                            Change
                        </Button>
                    ) : undefined
                }
            >
                <div className="space-y-0.5">
                    <div data-testid="own-website-summary">
                        {on ? OWN_WEBSITE_ON : OWN_WEBSITE_OFF}
                    </div>
                    {canChange ? null : (
                        <div className="text-xs text-muted-foreground">
                            Only an owner or admin can change it.
                        </div>
                    )}
                </div>
            </Row>
            {canChange && opened > 0 ? (
                <OwnWebsiteSheet
                    key={opened}
                    current={on}
                    open={open}
                    pending={pending}
                    onClose={close}
                    onSave={save}
                />
            ) : null}
        </Section>
    );
}

/** The switch, what turning it on does, and one Save. */
function OwnWebsiteSheet(props: ChoiceSheetProps<boolean>) {
    const { current, open, pending, onClose, onSave } = props;
    const id = useId();
    const [picked, setPicked] = useState(current);
    const turningOn = picked && !current;
    return (
        <FormSheet
            returnFocusTo={EDIT_ID}
            title="Use my own website"
            description="It applies as soon as you save. You can turn it off at any time."
            open={open}
            pending={pending}
            dirty={picked !== current}
            saveLabel={turningOn ? "Turn on" : "Save"}
            onClose={onClose}
            onSubmit={(e) => {
                e.preventDefault();
                if (picked === current) onClose();
                else onSave(picked);
            }}
        >
            <div className="flex items-center justify-between gap-4">
                <Label htmlFor={id} className="text-sm font-medium">
                    Use my own website
                </Label>
                <Switch
                    id={id}
                    checked={picked}
                    disabled={pending}
                    onCheckedChange={setPicked}
                />
            </div>
            {turningOn ? (
                <Notice tone="warning" role="note">
                    <ul className="list-disc space-y-1 pl-4">
                        <li>
                            This Saroh site stops showing at your web address
                            and at your own domain.
                        </li>
                        <li>
                            Your own website reads your products, posts,
                            services and bookings through the Saroh API.
                        </li>
                        <li>
                            You can still edit and publish this site. Turn this
                            off to show it again.
                        </li>
                    </ul>
                </Notice>
            ) : (
                <p className={NOTE}>
                    {picked
                        ? "This Saroh site isn't shown anywhere while it's on."
                        : "This Saroh site shows at your web address and your own domain."}
                </p>
            )}
        </FormSheet>
    );
}
