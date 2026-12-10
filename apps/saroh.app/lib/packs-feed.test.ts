import { describe, expect, it, vi } from "vitest";

import { hasPacks, packsFeed, timetablePacksHref } from "./packs-feed";

const PACK = {
    id: "k_1",
    name: "10 classes",
    description: null,
    credits: 10,
    validityDays: 60,
    price: "4500.00",
    currency: "INR",
    kind: "CLASSES" as const,
    singlePrice: "600.00",
};

describe("the Class packs block on a paused website (#800)", () => {
    it("tells the block the site isn't taking orders, only when it isn't", async () => {
        const paused = await packsFeed([{ type: "packs" }], "/contact", () =>
            Promise.resolve({
                packs: [PACK],
                payOnline: false,
                notTakingOrders: true,
            }),
        );
        expect(paused).toMatchObject({
            payOnline: false,
            notTakingOrders: true,
        });
        const open = await packsFeed([{ type: "packs" }], "/contact", () =>
            Promise.resolve({ packs: [PACK], payOnline: true }),
        );
        expect(open).not.toHaveProperty("notTakingOrders");
    });
});

describe("the Class packs block's packs on a served page (G20)", () => {
    it("reads nothing for a page without a Class packs block", async () => {
        const read = vi.fn(() =>
            Promise.resolve({ packs: [PACK], payOnline: true }),
        );
        const feed = await packsFeed(
            [{ type: "hero" }, { type: "plans" }],
            "/contact",
            read,
        );
        expect(feed).toBeUndefined();
        expect(read).not.toHaveBeenCalled();
    });

    it("reads once for a page with one, with where Ask goes and whether Buy works", async () => {
        const read = vi.fn(() =>
            Promise.resolve({ packs: [PACK], payOnline: false }),
        );
        const feed = await packsFeed(
            [{ type: "packs" }, { type: "packs" }],
            "/contact#enquiry",
            read,
        );
        expect(read).toHaveBeenCalledTimes(1);
        expect(feed).toEqual({
            packs: [PACK],
            payOnline: false,
            askHref: "/contact#enquiry",
        });
    });

    it("knows a Class packs block when it sees one", () => {
        expect(hasPacks([])).toBe(false);
        expect(hasPacks([{ type: "packs" }])).toBe(true);
    });

    it("reads packs for a Plans block that sells them too (DEC-228)", () => {
        expect(hasPacks([{ type: "plans", content: {} }])).toBe(false);
        expect(hasPacks([{ type: "plans", content: { show: "both" } }])).toBe(
            true,
        );
        expect(hasPacks([{ type: "plans", content: { show: "packs" } }])).toBe(
            true,
        );
    });
});

describe("a By class Timetable's class pack line (D19)", () => {
    const timetable = [{ type: "timetable", content: { variant: "byClass" } }];
    const pages = [
        { path: "/", isHome: true, sections: timetable },
        { path: "prices", isHome: false, sections: [{ type: "packs" }] },
    ];
    const onSale = () => Promise.resolve({ packs: [PACK], payOnline: true });

    it("links to the page that sells the packs", async () => {
        await expect(
            timetablePacksHref(timetable, pages, onSale),
        ).resolves.toBe("/prices");
    });

    it("has no link, and reads nothing, without a By class Timetable", async () => {
        const read = vi.fn(onSale);
        const week = [{ type: "timetable", content: { variant: "grid" } }];
        await expect(timetablePacksHref(week, pages, read)).resolves.toBeNull();
        expect(read).not.toHaveBeenCalled();
    });

    it("has no link with no pack on sale, a failed read or no page selling them", async () => {
        await expect(
            timetablePacksHref(timetable, pages, () =>
                Promise.resolve({ packs: [], payOnline: false }),
            ),
        ).resolves.toBeNull();
        await expect(
            timetablePacksHref(timetable, pages, () =>
                Promise.resolve({
                    packs: [PACK],
                    payOnline: true,
                    failed: true,
                }),
            ),
        ).resolves.toBeNull();
        await expect(
            timetablePacksHref(timetable, [pages[0]], onSale),
        ).resolves.toBeNull();
    });
});
