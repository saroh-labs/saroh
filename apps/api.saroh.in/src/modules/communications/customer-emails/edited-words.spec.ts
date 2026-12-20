// U7: an invoice send uses the business's published words, and falls back
// to Saroh's (the caller's own) with none, or with a broken row.
import { SECRET_LINK_SLOT } from "../transactional";
import { defaultDocument, invoiceDetails } from "./defaults";
import { editedWords } from "./edited-words";
import { noticeDetails, noticeSample } from "./notice-defaults";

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
    it("sends Saroh's words when a stored email lost its locked link", async () => {
        const doc = defaultDocument("INVOICE_SENT");
        doc.blocks = doc.blocks.filter((b) => b.type !== "button");
        const db = fakeDb({ id: "et_2", published: doc });
        expect(
            await editedWords(db, "org_1", "INVOICE_SENT", details),
        ).toBeNull();
    });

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

    it("renders a notice's published words with its details", async () => {
        const doc = defaultDocument("BOOKING_CONFIRMED");
        doc.subject = [{ text: "See you soon, " }, { detail: "firstName" }];
        const vars = noticeSample("BOOKING_CONFIRMED", {
            business: "Prana Yoga Studio",
            currency: "INR",
            timeZone: "Asia/Kolkata",
            now: new Date("2027-01-04T04:30:00.000Z"),
        });
        const out = await editedWords(
            fakeDb({ id: "et_5", published: doc }),
            "org_1",
            "BOOKING_CONFIRMED",
            noticeDetails(vars),
        );
        expect(out?.subject).toBe("See you soon, Meera");
        expect(out?.body).toContain("is booked.");
        expect(out?.body).toContain(
            'href="https://example.com/account/bookings"',
        );
    });
});
