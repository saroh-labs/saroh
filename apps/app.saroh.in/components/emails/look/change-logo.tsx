"use client";

import { Button } from "@saroh/ui/button";
import { showSuccess } from "@saroh/ui/toast";
import { useState } from "react";

import { BusinessLogoSheet } from "@/components/organizations/logo/business-logo-sheet";
import { useEmailsSaved } from "@/lib/emails/use-emails";
import { saveBusinessLogoInPlace } from "@/lib/organizations/settings-actions";

const CHANGE_LOGO_ID = "emails-change-logo";

/**
 * The Look page's logo (EMM4): the business's own logo sheet opened here,
 * for someone who may change the business's details; anyone else reads
 * who can. Saved, the Look reads again and the preview takes it.
 */
export function ChangeLogo({
    logoUrl,
    businessName,
    canSetLogo,
}: {
    logoUrl: string | null;
    businessName: string;
    canSetLogo: boolean;
}) {
    const saved = useEmailsSaved();
    // Counts openings, so each is a fresh draft; 0 is closed.
    const [opened, setOpened] = useState(0);
    const [open, setOpen] = useState(false);
    if (!canSetLogo) {
        return (
            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                An owner or admin can change the logo.
            </p>
        );
    }
    return (
        <>
            <Button
                id={CHANGE_LOGO_ID}
                type="button"
                variant="outline"
                aria-haspopup="dialog"
                onClick={() => {
                    setOpened((n) => n + 1);
                    setOpen(true);
                }}
            >
                {logoUrl ? "Change logo" : "Upload logo"}
            </Button>
            {opened > 0 ? (
                <BusinessLogoSheet
                    key={opened}
                    settings={{
                        name: businessName,
                        logo: logoUrl ? { url: logoUrl, mediaId: null } : null,
                    }}
                    open={open}
                    returnTo={CHANGE_LOGO_ID}
                    // The Look stays drawn, its edits kept: nothing revalidated.
                    save={saveBusinessLogoInPlace}
                    onClose={() => setOpen(false)}
                    onSaved={(_next, said) => {
                        showSuccess(said);
                        void saved();
                    }}
                />
            ) : null}
        </>
    );
}
