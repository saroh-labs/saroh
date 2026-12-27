import { siteStyleVariables, SOCIAL_LABELS } from "@saroh/block-contract";
import type { Prisma } from "@saroh/database";
import type { EmailBrand, EmailLook } from "@saroh/email-blocks";
import {
    DEFAULT_BUSINESS_LOOK,
    emailLookSchema,
    HEX,
    renderEmail,
} from "@saroh/email-blocks";

import { parseSiteStyle } from "../sites/site-style";

type Db = Pick<
    Prisma.TransactionClient,
    "organization" | "businessProfile" | "site" | "emailLook"
>;

/**
 * A business's email frame (ADR-012, plan 2026-12-16-004 U3): its logo,
 * colour and footer around the body Saroh's code built. Until a business
 * saves a Look in Emails, the colour is its website's accent, else its
 * invoice colour, else ink; the footer is its Business details. A
 * published Look (U7) replaces that derived look, when it still parses;
 * `savedLook: false` reads the derived one alone (the Look page's default).
 */
export async function businessEmailBrand(
    db: Db,
    organizationId: string,
    { savedLook = true }: { savedLook?: boolean } = {},
): Promise<{ brand: EmailBrand; look: EmailLook }> {
    const [org, profile, site, saved] = await Promise.all([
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
        // a published email Look takes its place below.
        db.site.findFirst({
            where: {
                organizationId,
                deletedAt: null,
                currentPublicationId: { not: null },
            },
            orderBy: { updatedAt: "desc" },
            select: { style: true },
        }),
        savedLook
            ? db.emailLook.findUnique({
                  where: { organizationId },
                  select: { published: true },
              })
            : null,
    ]);
    const published = saved?.published
        ? emailLookSchema.safeParse(saved.published)
        : null;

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
        look: published?.success
            ? published.data
            : {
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
 * `footer`: why the customer got it, and a switchable email's stop link.
 */
export function frameBusinessEmail(
    framing: { brand: EmailBrand; look: EmailLook },
    subject: string,
    bodyHtml: string,
    footer: { reason?: string; stopUrl?: string } = {},
): { html: string; text: string } {
    return renderEmail({
        ...framing,
        ...footer,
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
