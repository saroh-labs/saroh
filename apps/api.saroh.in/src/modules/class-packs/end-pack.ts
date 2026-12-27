import type { Prisma } from "@saroh/database";

/**
 * A pack's invoice taken back whole (credited in full, or voided) ends the
 * classes nobody has used: its use-by is now, so nothing spends from it
 * again. Classes used or booked keep their redemption. Never on a partial
 * credit, nor when the invoice is written again to correct it.
 */
export async function endPackOfInvoiceInTx(
    tx: Prisma.TransactionClient,
    organizationId: string,
    invoiceId: string,
    now: Date = new Date(),
): Promise<void> {
    await tx.packPurchase.updateMany({
        where: {
            organizationId,
            invoices: { some: { id: invoiceId, source: "PACK" } },
            expiresAt: { gt: now },
        },
        data: { expiresAt: now },
    });
}
