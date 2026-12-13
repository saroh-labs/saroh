/** Pure: `@saroh/database` is mocked so nothing here reads. */
jest.mock("@saroh/database", () => ({ prisma: {} }));

import { fillEmptyInTx } from "./reservation";

/**
 * A typed name fills a contact that has none and never replaces one
 * (UX-049): the booking page's rule, which a waitlist join shares.
 */
function tx() {
    const update = jest.fn().mockResolvedValue({ id: "c1" });
    return { update, tx: { contact: { update } } as never };
}
const blank = { id: "c1", firstName: null, lastName: " ", phone: null };

describe("fillEmptyInTx", () => {
    it("gives a nameless contact the typed name", async () => {
        const t = tx();
        await fillEmptyInTx(t.tx, blank, { bookerName: " Asha Rao Iyer " });
        expect(t.update).toHaveBeenCalledWith({
            where: { id: "c1" },
            data: { firstName: "Asha", lastName: "Rao Iyer" },
            select: { id: true },
        });
    });

    it("never replaces a name the contact has", async () => {
        const t = tx();
        await fillEmptyInTx(
            t.tx,
            { ...blank, firstName: "Asha" },
            { bookerName: "Someone Else" },
        );
        expect(t.update).not.toHaveBeenCalled();
    });

    it("writes nothing for no name", async () => {
        const t = tx();
        await fillEmptyInTx(t.tx, blank, { bookerName: "  " });
        await fillEmptyInTx(t.tx, blank, {});
        expect(t.update).not.toHaveBeenCalled();
    });
});
