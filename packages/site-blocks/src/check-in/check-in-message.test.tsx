import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SiteChromeFrame } from "../account/account-header";
import {
    alreadyWords,
    CheckInBar,
    CheckInMessage,
    CheckInScan,
    startsWords,
} from "./check-in-scan";
import type { ScanAnswer } from "./types";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
    usePathname: () => "/in",
}));

const ANSWER: ScanAnswer = {
    state: "visit",
    business: "Iron Yard",
    firstName: null,
    timezone: "Asia/Kolkata",
    at: "2026-12-22T01:22:00Z",
    class: null,
    choices: [],
    standing: null,
    visitsThisMonth: null,
    page: {
        greeting: true,
        classToday: true,
        daysLeft: true,
        visitsThisMonth: true,
        messageOn: false,
        message: "",
    },
};
const API = {
    checkIn: vi.fn(),
    signOut: vi.fn(),
};

describe("the scan page (FD-VG2-2)", () => {
    it("is drawn under the business's bar alone: no menu, footer or sticky bar", () => {
        const html = renderToStaticMarkup(
            <SiteChromeFrame
                header={<nav>MENU</nav>}
                footer={<footer>FOOTER</footer>}
                account
                checkInBar={<CheckInBar name="Iron Yard" />}
            >
                <p>page</p>
            </SiteChromeFrame>,
        );
        expect(html).toContain("Iron Yard");
        expect(html).toContain("Check in");
        expect(html).not.toContain("MENU");
        expect(html).not.toContain("FOOTER");
        expect(html).not.toContain("<a");
    });

    it("offers Not you? to a member with no first name", () => {
        const html = renderToStaticMarkup(
            <CheckInScan first={ANSWER} keys={{ k: "x" }} api={API} />,
        );
        expect(html).toContain("Not you? Use another email or number");
    });

    it("Already in names the class or the gym visit, and has Done", () => {
        expect(alreadyWords("6:52 am", { name: "Barbell basics" })).toBe(
            "You checked in at 6:52 am for Barbell basics. No need to scan again today.",
        );
        expect(alreadyWords("7:12 am", null)).toContain("for a gym visit.");
        const html = renderToStaticMarkup(
            <CheckInScan
                first={{ ...ANSWER, state: "already" }}
                keys={{ k: "x" }}
                api={API}
            />,
        );
        expect(html).toContain("for a gym visit");
        expect(html).toContain(">Done<");
    });

    it("Not a member: Book a class, and See memberships when the site sells them", () => {
        const notMember = { ...ANSWER, state: "notmember" as const };
        const without = renderToStaticMarkup(
            <CheckInScan first={notMember} keys={{ k: "x" }} api={API} />,
        );
        expect(without).toContain("Book a class");
        expect(without).not.toContain("See memberships");
        expect(without).not.toContain("free");
        const withPlans = renderToStaticMarkup(
            <CheckInScan
                first={notMember}
                keys={{ k: "x" }}
                api={API}
                membershipsHref="/prices"
            />,
        );
        expect(withPlans).toContain('href="/prices"');
        expect(withPlans).toContain("See memberships");
    });
});

describe("CheckInMessage", () => {
    it("asks for the desk's poster when /in has no key, never 'old code'", () => {
        const html = renderToStaticMarkup(
            <CheckInMessage kind="none" business="Iron Yard" />,
        );
        expect(html).toContain("Scan the poster by the desk");
        expect(html).not.toContain("Old code");
    });

    it("keeps the old-poster message for a replaced key", () => {
        const html = renderToStaticMarkup(
            <CheckInMessage kind="old" business="Iron Yard" />,
        );
        expect(html).toContain("Scan the new poster");
    });
});

describe("startsWords", () => {
    const now = new Date("2026-12-22T15:22:00Z");
    it("counts down to the class, as the board's card does", () => {
        expect(startsWords("2026-12-22T15:30:00Z", now)).toBe(
            "starts in 8 min",
        );
        expect(startsWords("2026-12-22T15:22:00Z", now)).toBe("starts now");
        expect(startsWords("2026-12-22T15:17:00Z", now)).toBe(
            "started 5 min ago",
        );
    });
});
