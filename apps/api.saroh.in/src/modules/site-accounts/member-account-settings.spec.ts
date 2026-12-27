import {
    classesShown,
    MEMBER_SHOWS_RECOMMENDED,
    memberView,
    showsOf,
} from "./member-account-settings";
import { visitsView } from "./member-visits";

const ALL_ON = MEMBER_SHOWS_RECOMMENDED;

describe("member account switches (DEC-316)", () => {
    it("reads no row as everything on", () => {
        expect(showsOf(null)).toEqual(ALL_ON);
    });

    it("never offers Pay with invoices hidden", () => {
        expect(memberView({ ...ALL_ON, invoices: false }).payOnline).toBe(
            false,
        );
        expect(memberView(ALL_ON).payOnline).toBe(true);
    });

    it("keeps only the classes the business shows", () => {
        const classes = { membership: { plan: "Unlimited" }, packs: [{}] };
        expect(classesShown(classes, ALL_ON)).toEqual(classes);
        expect(classesShown(classes, { ...ALL_ON, membership: false })).toEqual(
            { membership: null, packs: [{}] },
        );
        expect(classesShown(classes, { ...ALL_ON, packs: false })).toEqual({
            membership: { plan: "Unlimited" },
            packs: [],
        });
        expect(
            classesShown(classes, {
                ...ALL_ON,
                membership: false,
                packs: false,
            }),
        ).toBeNull();
        expect(classesShown(null, ALL_ON)).toBeNull();
    });
});

describe("visitsView", () => {
    it("counts the last 30 days and lists every visit, newest first", () => {
        const now = new Date("2026-12-21T04:00:00.000Z");
        const day = 86_400_000;
        const at = [1, 10, 31, 80].map(
            (d) => new Date(now.getTime() - d * day),
        );
        expect(visitsView(at, now, "Asia/Kolkata")).toEqual({
            last30: 2,
            visits: at.map((d) => d.toISOString()),
            timezone: "Asia/Kolkata",
        });
    });
});
