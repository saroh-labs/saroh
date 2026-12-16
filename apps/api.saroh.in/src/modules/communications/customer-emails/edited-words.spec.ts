// U7: an invoice send uses the business's published words, and falls back
// to Saroh's (the caller's own) with none, or with a broken row.
import { SECRET_LINK_SLOT } from "../transactional";
import { defaultDocument, invoiceDetails } from "./defaults";
import { editedWords } from "./edited-words";

function fakeDb(row: { id: string; published: unknown } | null) {
    return {
        emailTemplate: { findUnique: jest.fn().mockResolvedValue(row) },
        emailLook: { findUnique: jest.fn().mockResolvedValue(null) },
        organization: {
            findUnique: jest
                .fn()
                .mockResolvedValue({ name: "Prana Yoga Studio" }),
        },
        businessProfile: { findUnique: jest.fn().mockResolvedValue(null) },
        site: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as Parameters<typeof editedWords>[0];
}

const details = invoiceDetails("INVOICE_SENT", {
    business: "Prana Yoga Studio",
    firstName: "Meera",
    number: "INV-0042",
    total: "₹2,400.00",
    dueOn: "3 Jan 2027",
    overdue: false,
});

describe("editedWords", () => {
    it("renders the published document's blocks, unframed, with the link slot", async () => {
        const doc = defaultDocument("INVOICE_SENT");
        doc.subject = [{ text: "Your bill from " }, { detail: "business" }];
        const db = fakeDb({ id: "et_1", published: doc });
        const out = await editedWords(db, "org_1", "INVOICE_SENT", details);
        expect(out?.subject).toBe("Your bill from Prana Yoga Studio");
        expect(out?.body).toContain(`href="${SECRET_LINK_SLOT}"`);
        expect(out?.body).not.toContain("<!doctype");
        expect(db.emailTemplate.findUnique).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    organizationId_kind: {
                        organizationId: "org_1",
                        kind: "INVOICE_SENT",
                    },
                },
            }),
        );
    });

    it("is null with nothing published: today's words go", async () => {
        expect(
            await editedWords(fakeDb(null), "org_1", "INVOICE_SENT", details),
        ).toBeNull();
        expect(
            await editedWords(
                fakeDb({ id: "et_2", published: null }),
                "org_1",
                "INVOICE_SENT",
                details,
            ),
        ).toBeNull();
    });

    it("is null for a row that no longer parses, or holds trusted HTML", async () => {
        expect(
            await editedWords(
                fakeDb({ id: "et_3", published: { subject: [] } }),
                "org_1",
                "INVOICE_SENT",
                details,
            ),
        ).toBeNull();
        const trusted = {
            subject: [{ text: "Hi" }],
            blocks: [{ type: "trusted", id: "x", html: "<script>" }],
        };
        expect(
            await editedWords(
                fakeDb({ id: "et_4", published: trusted }),
                "org_1",
                "INVOICE_SENT",
                details,
            ),
        ).toBeNull();
    });
});
