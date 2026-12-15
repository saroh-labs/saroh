// LA-3: `?from=x` reached Prisma as an Invalid Date and answered 500.
jest.mock("posthog-node", () => ({ PostHog: class {} }));
jest.mock("@saroh/database", () => ({
    prisma: {},
    outsideOrgContext: jest.fn(),
    runInOrgContext: jest.fn(),
}));
// The guards are not what is tested: each lets the request through.
jest.mock("../../common/guards/better-auth.guard", () => ({
    BetterAuthGuard: class {
        canActivate = () => true;
    },
}));
jest.mock("../../common/guards/organization.guard", () => ({
    OrganizationGuard: class {
        canActivate = () => true;
    },
}));
jest.mock("../capabilities/module-enforcement.guard", () => ({
    ModuleEnforcementGuard: class {
        canActivate = () => true;
    },
}));
// Nor the other reads' services, whose SQL needs the real Prisma.
jest.mock("./takings.service", () => ({ TakingsService: class {} }));
jest.mock("./sells.service", () => ({ SellsService: class {} }));
jest.mock("./sources.service", () => ({ SourcesService: class {} }));
jest.mock("./suggestions.service", () => ({ SuggestionsService: class {} }));
jest.mock("./site-links.service", () => ({ SiteLinksService: class {} }));

import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";

import { AllExceptionsFilter } from "../../common/filters/all-exceptions.filter";
import { AnalyticsController } from "./analytics.controller";
import { AnalyticsService } from "./analytics.service";
import { SellsService } from "./sells.service";
import { SiteLinksService } from "./site-links.service";
import { SourcesService } from "./sources.service";
import { SuggestionsService } from "./suggestions.service";
import { TakingsService } from "./takings.service";

describe("GET organizations/:id/analytics", () => {
    const getDashboard = jest.fn().mockResolvedValue([]);
    let app: INestApplication;
    let url: string;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            controllers: [AnalyticsController],
            providers: [
                { provide: AnalyticsService, useValue: { getDashboard } },
                ...[
                    TakingsService,
                    SellsService,
                    SourcesService,
                    SuggestionsService,
                    SiteLinksService,
                ].map((provide) => ({ provide, useValue: {} })),
            ],
        }).compile();
        app = moduleRef.createNestApplication({ logger: false });
        app.useGlobalFilters(new AllExceptionsFilter());
        await app.listen(0, "127.0.0.1");
        url = `${await app.getUrl()}/organizations/org_1/analytics`;
    });
    afterAll(() => app.close());

    it("answers a from or to that is not a date 400, before the read", async () => {
        for (const query of [
            "from=x&to=y",
            "to=31-31-2026",
            "from=",
            // Dates Postgres can't store were a 500 (LA3-3).
            "from=0000-01-01",
            "from=-000001-01-01",
            "to=-271821-04-20",
        ]) {
            const res = await fetch(`${url}?${query}`);
            expect(res.status).toBe(400);
        }
        expect(getDashboard).not.toHaveBeenCalled();
    });

    it("reads with the dates given, and with none", async () => {
        expect((await fetch(`${url}?from=2026-12-01&siteId=s1`)).status).toBe(
            200,
        );
        expect(getDashboard).toHaveBeenLastCalledWith(undefined, {
            siteId: "s1",
            type: undefined,
            from: new Date("2026-12-01"),
            to: undefined,
        });
        expect((await fetch(url)).status).toBe(200);
    });
});
