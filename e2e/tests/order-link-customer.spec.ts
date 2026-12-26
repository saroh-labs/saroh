// @covers accounts:/login app:/open app:/commerce/orders api:orders api:customer-workspace
import { expect, test } from "@playwright/test";

import {
    makeContact,
    northwind,
    NW_STORE,
    orderLine,
    stamp,
} from "../fixtures/own-data";
import { useSession } from "../fixtures/sessions";
import { demoUser } from "../playwright.config";

/**
 * "Link to a customer" (DEC-316, VG9-Notes "Fix by hand"): a walk-in order
 * at Northwind gets the person picked from the name-or-phone search, and
 * the order then opens their page. Desk and phone, from each project. The
 * test makes its own contact and order; nothing it reads is shared.
 */
const NORTHWIND = "seed_org";

test("links a walk-in order to the person picked by name", async ({
    page,
}, testInfo) => {
    await useSession(page, demoUser);
    await page.goto(`/open/${NORTHWIND}`);
    const tag = stamp(testInfo);
    const person = await makeContact(page.request, {
        firstName: "Rhea",
        lastName: `Link ${tag}`,
        email: `link-${tag}@example.com`,
    });
    const productId = await orderLine(page.request);
    const { id } = await northwind(page.request).post<{ id: string }>(
        `/stores/${NW_STORE}/orders`,
        { walkIn: {}, items: [{ productId, quantity: 1 }] },
    );

    await page.goto(`/commerce/orders/${id}`);
    await expect(
        page.getByText("Not linked to a customer", { exact: false }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Link to a customer" }).click();

    const sheet = page.getByRole("dialog", { name: "Link to a customer" });
    await sheet
        .getByRole("textbox", { name: "Name or phone" })
        .fill(person.name);
    await sheet.getByRole("button", { name: new RegExp(person.name) }).click();
    await expect(sheet).toBeHidden();

    await expect(
        page
            .getByText(`Linked to ${person.name}`)
            .locator("visible=true")
            .first(),
    ).toBeVisible();
    await expect(
        page.getByRole("button", { name: "Link to a customer" }),
    ).toBeHidden();
    await expect(
        page.getByRole("region", { name: "Customer" }).getByRole("link", {
            name: person.name,
        }),
    ).toBeVisible();
});
