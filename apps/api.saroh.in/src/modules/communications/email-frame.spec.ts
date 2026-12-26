import { businessEmailBrand, frameBusinessEmail } from "./email-frame";

function fakeDb(over: {
    profile?: Record<string, unknown> | null;
    style?: unknown;
    name?: string;
    look?: unknown;
}) {
    return {
        emailLook: {
            findUnique: jest
                .fn()
                .mockResolvedValue(
                    over.look === undefined ? null : { published: over.look },
                ),
        },
        organization: {
            findUnique: jest
                .fn()
                .mockResolvedValue({ name: over.name ?? "Prana Yoga Studio" }),
        },
        businessProfile: {
            findUnique: jest.fn().mockResolvedValue(over.profile ?? null),
        },
        site: {
            findFirst: jest
                .fn()
                .mockResolvedValue(
                    over.style === undefined ? null : { style: over.style },
                ),
        },
    } as unknown as Parameters<typeof businessEmailBrand>[0];
}

describe("businessEmailBrand", () => {
    const saved = {
        colour: "#225544",
        buttons: "outline",
        corners: "pill",
        font: "classic",
        background: "white",
        logoSize: 48,
        footer: {
            signOff: "Team Prana",
            showAddress: false,
            showWebsite: true,
            showSocials: false,
        },
    };

    it("uses the published Look when there is one (U7)", async () => {
        const { look } = await businessEmailBrand(
            fakeDb({ profile: { invoiceColour: "#8a3b2e" }, look: saved }),
            "org_1",
        );
        expect(look).toEqual(saved);
    });

    it("falls back to the derived look when the saved one doesn't parse, or when asked for it", async () => {
        const broken = await businessEmailBrand(
            fakeDb({
                profile: { invoiceColour: "#8a3b2e" },
                look: { ...saved, colour: "red" },
            }),
            "org_1",
        );
        expect(broken.look.colour).toBe("#8A3B2E");
        const derived = await businessEmailBrand(
            fakeDb({ profile: { invoiceColour: "#8a3b2e" }, look: saved }),
            "org_1",
            { savedLook: false },
        );
        expect(derived.look.colour).toBe("#8A3B2E");
    });

    it("takes the footer from Business details and the colour from the invoice colour without a site", async () => {
        const { brand, look } = await businessEmailBrand(
            fakeDb({
                profile: {
                    logoUrl: null,
                    website: "pranayoga.example.com",
                    addressLine1: "2nd floor, 41 MG Road",
                    addressLine2: null,
                    city: "Rohtak",
                    postalCode: "124001",
                    socialLinks: {
                        instagram: "https://instagram.com/prana.example",
                        bad: "javascript:alert(1)",
                    },
                    invoiceColour: "#8a3b2e",
                },
            }),
            "org_1",
        );
        expect(brand.name).toBe("Prana Yoga Studio");
        expect(brand.address).toBe("2nd floor, 41 MG Road, Rohtak 124001");
        expect(brand.website).toBe("https://pranayoga.example.com");
        expect(brand.socials).toEqual([
            {
                label: "Instagram",
                url: "https://instagram.com/prana.example",
            },
        ]);
        expect(look.colour).toBe("#8A3B2E");
    });

    it("falls back to ink and the business name with nothing set", async () => {
        const { brand, look } = await businessEmailBrand(
            fakeDb({ profile: null, name: "  " }),
            "org_1",
        );
        expect(brand.name).toBe("Your business");
        expect(look.colour).toBe("#1D1D1B");
        expect(brand.address).toBeNull();
    });

    it("ignores a style it can't read", async () => {
        const { look } = await businessEmailBrand(
            fakeDb({ profile: null, style: "not a style" }),
            "org_1",
        );
        expect(look.colour).toBe("#1D1D1B");
    });
});

describe("frameBusinessEmail", () => {
    it("wraps the body, keeps its slots and never shows Saroh's mark", async () => {
        const framing = await businessEmailBrand(
            fakeDb({ profile: { invoiceColour: "#2F5D4E" } }),
            "org_1",
        );
        const { html, text } = frameBusinessEmail(
            framing,
            "Your booking",
            '<p>Hi Meera,</p><p><a href="{{secret_link}}">{{secret_link}}</a></p>',
        );
        expect(html).toContain('<p style="margin:0 0 16px">Hi Meera,</p>');
        expect(html).toContain('href="{{secret_link}}"');
        expect(html).toContain("<title>Your booking</title>");
        expect(html).toContain("Prana Yoga Studio");
        expect(html).not.toContain("saroh<span");
        expect(text).toContain("Hi Meera,");
    });
});
