import { parseCatalog } from "@saroh/pricing-catalog";
import { describe, expect, it } from "vitest";

import { gymPlanLines } from "./plans";

const words = {
    site: "Site",
    domain: "Domain",
    payments: "Payments",
    noPayments: "Invoices",
    memberships: "Memberships",
    trainers: "coaches",
    branches: "branches",
};

const row = (id: string, cells: Record<string, string | null>) => ({
    id,
    name: id,
    group: "one",
    cells: Object.fromEntries(
        Object.entries(cells).map(([plan, text]) => [
            plan,
            text === null ? { inc: false } : { inc: true, text, card: text },
        ]),
    ),
});

// Made up on purpose: no real plan, price or limit (the repo is public).
const catalog = (payments: string | null = "Yes") =>
    parseCatalog({
        plans: [
            { id: "free", name: "Free", pricePaise: 0, tagline: "" },
            { id: "grow", name: "Grow", pricePaise: 11_100, tagline: "" },
            { id: "pro", name: "Pro", pricePaise: 22_200, tagline: "" },
        ],
        groups: [{ id: "one", name: "One" }],
        modules: [
            row("website", {
                free: "saroh.app address",
                grow: "Your own domain",
                pro: "Your own domain",
            }),
            row("payments", { free: payments, grow: "Yes", pro: "Yes" }),
            row("subscriptions", { free: null, grow: "Yes", pro: "Yes" }),
            row("members", { free: "1 person", grow: "3 people", pro: "9" }),
        ],
        yearly: { on: false, paid: 10 },
        gst: { show: "excl" },
        addons: [],
    });

describe("a gym's plan lines", () => {
    it("come from the catalogue, each plan saying only what it adds", () => {
        expect(gymPlanLines(catalog(), "free", words)).toEqual([
            "Site",
            "Payments",
            "Just you",
        ]);
        expect(gymPlanLines(catalog(), "grow", words)).toEqual([
            "Memberships",
            "You and two coaches",
            "Domain",
        ]);
    });

    it("say who writes the bills where Free takes no payments", () => {
        expect(gymPlanLines(catalog(null), "free", words)).toContain(
            "Invoices",
        );
        expect(gymPlanLines(catalog(null), "grow", words)).toContain(
            "Payments",
        );
    });

    it("leave out a row the edition doesn't sell yet", () => {
        expect(
            gymPlanLines(catalog(), "grow", words, new Set(["subscriptions"])),
        ).not.toContain("Memberships");
    });
});
