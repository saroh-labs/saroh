import { SOCIAL_LABELS, siteStyleVariables } from "@saroh/block-contract";
import type { Prisma } from "@saroh/database";
import type { EmailBrand, EmailLook } from "@saroh/email-blocks";
import { DEFAULT_BUSINESS_LOOK, HEX, renderEmail } from "@saroh/email-blocks";

import { parseSiteStyle } from "../sites/site-style";

type Db = Pick<
    Prisma.TransactionClient,
    "organization" | "businessProfile" | "site"
>;

/**
 * A business's email frame (ADR-012, plan 2026-12-16-004 U3): its logo,
 * colour and footer around the body Saroh's code built. Until a business
 * saves a Look in Emails, the colour is its website's accent, else its
 * invoice colour, else ink; the footer is its Business details.
 */
export async function businessEmailBrand(
    db: Db,
    organizationId: string,
): Promise<{ brand: EmailBrand; look: EmailLook }> {
    const [org, profile, site] = await Promise.all([
        db.organization.findUnique({
            where: { id: organizationId },
            select: { name: true },
        }),
        db.businessProfile.findUnique({
            where: { organizationId },
            select: {
                logoUrl: true,
                website: true,
                addressLine1: true,
                addressLine2: true,
                city: true,
                postalCode: true,
                socialLinks: true,
                invoiceColour: true,
            },
        }),
        // shortcut: the draft style of the business's newest published site;
        // a saved email Look (U6/U11) replaces this read.
        db.site.findFirst({
            where: {
                organizationId,
                deletedAt: null,
                currentPublicationId: { not: null },
            },
            orderBy: { updatedAt: "desc" },
            select: { style: true },
        }),
    ]);

    const name =
        org?.name.trim().replace(/^$/, "Your business") ?? "Your business";
    const address = [
        profile?.addressLine1,
        profile?.addressLine2,
        [profile?.city, profile?.postalCode].filter(Boolean).join(" "),
    ]
        .map((l) => l?.trim())
        .filter(Boolean)
        .join(", ");

    return {
        brand: {
            kind: "business",
            name,
            logoUrl: profile?.logoUrl ?? null,
            address: address || null,
            website: httpsOrNull(profile?.website),
            socials: socialsOf(profile?.socialLinks),
        },
        look: {
            ...DEFAULT_BUSINESS_LOOK,
            colour:
                websiteAccent(site?.style) ??
                hexOrNull(profile?.invoiceColour) ??
                DEFAULT_BUSINESS_LOOK.colour,
        },
    };
}

/**
 * Today's email body (HTML Saroh's code built and escaped) inside the
 * business's frame. Slots (`{{secret_link}}`) pass through untouched.
 */
export function frameBusinessEmail(
    framing: { brand: EmailBrand; look: EmailLook },
    subject: string,
    bodyHtml: string,
): { html: string; text: string } {
    return renderEmail({
        ...framing,
        doc: {
            subject: [{ text: subject || framing.brand.name }],
            blocks: [{ type: "trusted", id: "body", html: bodyHtml }],
        },
    });
}

function websiteAccent(style: unknown): string | null {
    if (style === null || style === undefined) return null;
    try {
        return hexOrNull(
            siteStyleVariables(parseSiteStyle(style))["--site-accent"],
        );
    } catch {
        return null;
    }
}

function hexOrNull(v: string | null | undefined): string | null {
    return v && HEX.test(v) ? v.toUpperCase() : null;
}

function httpsOrNull(v: string | null | undefined): string | null {
    const s = v?.trim();
    if (!s) return null;
    const url = /^https?:\/\//i.test(s) ? s : `https://${s}`;
    return /^https?:\/\/[^\s"'<>]+$/i.test(url) ? url : null;
}

function socialsOf(json: unknown): { label: string; url: string }[] {
    if (!json || typeof json !== "object" || Array.isArray(json)) return [];
    return Object.entries(json as Record<string, unknown>).flatMap(
        ([network, url]) =>
            typeof url === "string" && /^https:\/\//i.test(url)
                ? [
                      {
                          label:
                              (
                                  SOCIAL_LABELS as Readonly<
                                      Record<string, string | undefined>
                                  >
                              )[network] ?? network,
                          url,
                      },
                  ]
                : [],
    );
}
