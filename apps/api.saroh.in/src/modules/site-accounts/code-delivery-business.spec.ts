import { SiteCodeAlerts, SiteCodeDelivery } from "./code-delivery";

const details = {
    code: "123456",
    businessName: "Prana Yoga Studio",
    minutes: 10,
};

describe("SiteCodeDelivery with the business's own email service", () => {
    it("sends through the business and never through Saroh when that works", async () => {
        const saroh = jest.fn(() => Promise.resolve("sent" as const));
        const business = jest.fn(() => Promise.resolve("sent" as const));
        const d = new SiteCodeDelivery(
            new SiteCodeAlerts(),
            saroh,
            [0, 0],
            business,
        );
        await expect(
            d.deliver("org_1", "meera@example.com", details),
        ).resolves.toBe(true);
        expect(business).toHaveBeenCalledWith(
            "org_1",
            "meera@example.com",
            details,
        );
        expect(saroh).not.toHaveBeenCalled();
    });

    it("falls back to Saroh's code stream when the business's send fails", async () => {
        const saroh = jest.fn(() => Promise.resolve("sent" as const));
        const business = jest.fn(() => Promise.resolve("failed" as const));
        const d = new SiteCodeDelivery(
            new SiteCodeAlerts(),
            saroh,
            [0, 0],
            business,
        );
        await expect(
            d.deliver("org_1", "meera@example.com", details),
        ).resolves.toBe(true);
        expect(saroh).toHaveBeenCalledTimes(1);
    });

    it("falls back when the business has no email service, or the check throws", async () => {
        for (const business of [
            jest.fn(() => Promise.resolve("no-provider" as const)),
            jest.fn(() => Promise.reject(new Error("db down"))),
        ]) {
            const saroh = jest.fn(() => Promise.resolve("sent" as const));
            const d = new SiteCodeDelivery(
                new SiteCodeAlerts(),
                saroh,
                [0, 0],
                business,
            );
            await expect(
                d.deliver("org_1", "meera@example.com", details),
            ).resolves.toBe(true);
            expect(saroh).toHaveBeenCalledTimes(1);
        }
    });
});
