import { z } from "zod";

/**
 * How every email of one sender looks (ADR-012). A business's Look starts from
 * its website and Business details; Saroh's is fixed (DEC-005 ink + saffron).
 */
export const HEX = /^#[0-9a-fA-F]{6}$/;

export const emailLookSchema = z.object({
    /** Main colour: buttons, links, the logo tile when there's no logo. */
    colour: z.string().regex(HEX),
    buttons: z.enum(["filled", "outline", "soft"]),
    corners: z.enum(["square", "rounded", "pill"]),
    font: z.enum(["clean", "classic"]),
    background: z.enum(["grey", "white", "tint"]),
    logoSize: z.number().int().min(24).max(96),
    footer: z.object({
        signOff: z.string().max(80),
        showAddress: z.boolean(),
        showWebsite: z.boolean(),
        showSocials: z.boolean(),
    }),
});
export type EmailLook = z.infer<typeof emailLookSchema>;

/** Who an email is from, as the frame draws it. Every field is plain text. */
export interface EmailBrand {
    kind: "business" | "saroh";
    name: string;
    /** https URL of the logo image; without one the frame draws the initial. */
    logoUrl?: string | null;
    address?: string | null;
    /** https URL. */
    website?: string | null;
    socials?: readonly { label: string; url: string }[];
    /**
     * Saroh's own footer links ("Help", "Privacy"), after its name. And for
     * Saroh only, `logoUrl` may be `cid:…`: the logo sent inline with the mail.
     */
    links?: readonly { label: string; url: string }[];
}

export const DEFAULT_BUSINESS_LOOK: EmailLook = {
    colour: "#1D1D1B",
    buttons: "filled",
    corners: "rounded",
    font: "clean",
    background: "grey",
    logoSize: 40,
    footer: {
        signOff: "",
        showAddress: true,
        showWebsite: true,
        showSocials: true,
    },
};

/** Saroh's own emails: ink buttons, the saffron only in the mark (DEC-005). */
export const SAROH_LOOK: EmailLook = {
    colour: "#1D1D1B",
    buttons: "filled",
    corners: "rounded",
    font: "clean",
    background: "grey",
    logoSize: 32,
    footer: {
        signOff: "Team Saroh",
        showAddress: true,
        showWebsite: true,
        showSocials: false,
    },
};

export const FONT_STACK: Record<EmailLook["font"], string> = {
    clean: "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif",
    classic: "Georgia,'Times New Roman',Times,serif",
};

export const BACKGROUND: Record<EmailLook["background"], string> = {
    grey: "#F5F5F3",
    white: "#FFFFFF",
    tint: "", // worked out from the colour
};

export const RADIUS: Record<EmailLook["corners"], number> = {
    square: 0,
    rounded: 8,
    pill: 999,
};
