"use client";

import type { TemplateContext } from "@saroh/templates";
import { completeProfile, completeProfileContext } from "@saroh/templates";
import { useEffect, useState } from "react";

import { readTemplatePreview } from "@/lib/sites/actions";
import type { TemplatePreviewDetails } from "@/lib/sites/template-preview";

/** The business's own details for a preview, as they load. */
export type DetailsRead =
    | { status: "loading" }
    | { status: "ready"; details: TemplatePreviewDetails }
    | { status: "failed"; retry: () => void };

/**
 * The business's own details a template's preview is drawn with (DEC-216),
 * read once when the choice is shown (the chosen line names them too), and
 * again on Try again. A failed read draws the sample, said once.
 */
export function usePreviewDetails(enabled = true): DetailsRead {
    const [read, setRead] = useState<"loading" | TemplatePreviewDetails | null>(
        "loading",
    );
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!enabled) return;
        let live = true;
        readTemplatePreview().then(
            (details) => {
                if (live) setRead(details);
            },
            () => {
                if (live) setRead(null);
            },
        );
        return () => {
            live = false;
        };
    }, [enabled, attempt]);

    if (read === "loading") return { status: "loading" };
    if (read) return { status: "ready", details: read };
    return {
        status: "failed",
        retry: () => {
            setRead("loading");
            setAttempt((n) => n + 1);
        },
    };
}

/** The words of a business a profile's sample fills in where it has none. */
const OWN_WORDS = [
    "organizationName",
    "legalName",
    "tagline",
    "description",
    "contactEmail",
    "websiteUrl",
    "area",
] as const satisfies readonly (keyof TemplateContext)[];

/**
 * A business's details drawn as one of Complete's profiles (layout
 * library U11): the profile decides what is laid down (its modules, its
 * trade's photo briefs), and the business's own words go in wherever it
 * has them, the profile's sample words only where it has none. Its
 * services, place and team stay its own. Unknown profile: as they are.
 */
export function withProfileWords(
    details: TemplatePreviewDetails,
    profileId: string,
): TemplatePreviewDetails {
    const profile = completeProfile(profileId);
    if (!profile) return details;
    const own = details.context;
    const context: TemplateContext = completeProfileContext(profile);
    for (const key of OWN_WORDS) {
        const value = own[key];
        if (typeof value === "string" && value.trim() !== "") {
            context[key] = value;
        }
    }
    // The deployment's media host, for a template's own photos.
    if (own.mediaBase) context.mediaBase = own.mediaBase;
    // Its own services, where the profile lists any.
    if (own.serviceIds?.length && context.serviceIds?.length) {
        context.serviceIds = own.serviceIds;
    }
    return { ...details, context };
}
