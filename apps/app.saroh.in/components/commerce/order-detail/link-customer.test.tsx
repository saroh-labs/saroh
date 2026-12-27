import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/orders/actions", () => ({ linkCustomer: vi.fn() }));
vi.mock("@/lib/orders/use-orders", () => ({
    useOrderSave: () => ({ orgId: "org_1", saved: vi.fn() }),
}));
vi.mock("@/lib/customers/actions", () => ({ findCustomers: vi.fn() }));

import { LINK_CUSTOMER_WHY, LinkCustomer } from "./link-customer";

/** "Link to a customer" (DEC-316): on for order:edit, off with why. */
describe("LinkCustomer", () => {
    const render = (canEdit: boolean, canSearch = true) =>
        renderToStaticMarkup(
            <LinkCustomer
                orderId="o1"
                canEdit={canEdit}
                canSearch={canSearch}
            />,
        );

    it("offers the button to whoever can change orders", () => {
        const html = render(true);
        expect(html).toContain("Link to a customer");
        expect(html).not.toMatch(/<button[^>]* disabled=""/);
        expect(html).not.toContain("can link one");
    });

    it("turns it off for staff, with the one line why", () => {
        const html = render(false);
        expect(html).toMatch(/<button[^>]* disabled=""/);
        expect(html).toContain(LINK_CUSTOMER_WHY);
    });
});
