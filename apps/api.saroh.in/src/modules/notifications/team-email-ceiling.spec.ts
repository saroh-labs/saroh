jest.mock("../../env", () => ({ env: {} }));

import {
    TEAM_EMAILS_PER_BUSINESS_PER_DAY,
    teamEmailAllowed,
} from "./team-email-ceiling";

it("lets a business's team be emailed up to the day's ceiling, per kind", async () => {
    for (let i = 0; i < TEAM_EMAILS_PER_BUSINESS_PER_DAY; i++) {
        expect(await teamEmailAllowed("org_1", "enquiry")).toBe(true);
    }
    expect(await teamEmailAllowed("org_1", "enquiry")).toBe(false);
    // Another kind, and another business, are counted apart.
    expect(await teamEmailAllowed("org_1", "message")).toBe(true);
    expect(await teamEmailAllowed("org_2", "enquiry")).toBe(true);
});
