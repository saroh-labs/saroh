// @covers app:/emails app:/emails/edit/[key] app:/open api:communications api:capabilities api:organizations api:admin
import { expect, test } from "@playwright/test";

import { canvas, rollOutEmails, wordsField } from "../fixtures/emails-area";
import { northwind } from "../fixtures/own-data";
import { pressUntil } from "../fixtures/press";
import { asOwner, onPhone, openNorthwindAs } from "../fixtures/roles";
import { people } from "../fixtures/sessions";
import { NORTHWIND_ORG, urls } from "../playwright.config";

/**
 * Someone who may read emails but not change them (`message:read`
 * without `comms:manage`), desk and phone: Maya, a Member on Northwind,
 * given only `message:read` for this test. The list's switches are there
 * but none can be flipped, and the editor opens to look only: no Publish,
 * no Send test, its fields disabled, one quiet line saying so.
 *
 * `@serial`: Emails is rolled out and turned on for Northwind, which every
 * other spec's menu reads. Everything is put back in `finally`: Maya's
 * extra permissions, the module and the rollout.
 */

const VIEW_ONLY = "You can look. Ask an owner or admin to change emails.";

interface MemberRow {
    userId: string;
    email?: string;
    user?: { email?: string };
    extraActions?: string[];
}

interface ModuleView {
    key: string;
    lifecycle: string;
}

test(
    "a reader without comms:manage sees the list without working switches and the editor read-only",
    { tag: "@serial" },
    async ({ browser, page }, testInfo) => {
        test.setTimeout(150_000);
        const owner = await asOwner(browser);
        const nw = northwind(owner.request);
        const members = await nw.get<MemberRow[]>("/members");
        const maya = members.find(
            (m) => (m.email ?? m.user?.email) === people.northwindMember.email,
        );
        expect(maya, "Maya is on Northwind").toBeTruthy();
        if (!maya) return;
        const extras = maya.extraActions ?? [];
        const was =
            (await nw.get<{ data: ModuleView[] }>("/modules")).data.find(
                (m) => m.key === "EMAILS",
            )?.lifecycle ?? null;

        try {
            await rollOutEmails(browser, NORTHWIND_ORG, true, testInfo);
            await nw.put("/modules/EMAILS", { status: "ENABLED", setup: {} });
            await nw.put(`/members/${maya.userId}/extra-actions`, {
                actions: [...new Set([...extras, "message:read"])],
            });

            await openNorthwindAs(page, "northwindMember");
            // Maya's session is shared with other specs: the app keeps her
            // gate answers (modules, role) for 30s (lib/access/gate-memo.ts),
            // so one from before the module and permission changes above
            // would 404 the page. A new epoch is what her browser gets after
            // a save; the page then reads them fresh.
            await page.context().addCookies([
                {
                    name: "gate_epoch",
                    value: `emails-view-only-${Date.now().toString(36)}`,
                    url: urls.APP_URL,
                },
            ]);
            await page.goto("/emails");
            await expect(
                page.getByRole("heading", { name: "Emails", level: 1 }),
            ).toBeVisible();
            await expect(
                page.getByText(
                    "Your role can read these emails but not change them.",
                    { exact: false },
                ),
            ).toBeVisible();
            const switches = page.getByRole("switch").filter({ visible: true });
            await expect(switches.first()).toBeVisible();
            for (const s of await switches.all())
                await expect(s).toBeDisabled();

            await page.goto("/emails/edit/INVOICE");
            await expect(page.getByText(VIEW_ONLY)).toHaveCount(1);
            await expect(
                page.getByRole("button", { name: /^Publish/ }),
            ).toHaveCount(0);
            await expect(
                page.getByRole("button", { name: "Send test" }),
            ).toHaveCount(0);
            await expect(
                page.getByRole("button", { name: "Add block" }),
            ).toHaveCount(0);
            if (onPhone(page)) {
                await expect(
                    page.getByRole("button", {
                        name: "Send a test",
                    }),
                ).toBeDisabled();
            }

            // A block still opens, to look at: its words can't be typed in.
            await pressUntil(
                canvas(page).locator('[data-block="intro"]'),
                wordsField(page),
            );
            await expect(wordsField(page)).toHaveAttribute(
                "contenteditable",
                "false",
            );
        } finally {
            await nw.put(`/members/${maya.userId}/extra-actions`, {
                actions: extras,
            });
            if (was !== "ENABLED") {
                await nw.put("/modules/EMAILS", {
                    status: "DISABLED",
                });
                await rollOutEmails(browser, NORTHWIND_ORG, false, testInfo);
            }
            await owner.close();
        }
    },
);
