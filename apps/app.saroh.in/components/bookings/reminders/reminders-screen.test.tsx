import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { ReminderSettingsView } from "@/lib/bookings-reminders/queries";
import { RemindersScreen } from "./reminders-screen";

let view: ReminderSettingsView;

vi.mock("@/lib/bookings-reminders/use-reminders", () => ({
    useReminders: () => ({ data: view }),
    useRemindersPut: () => vi.fn(),
}));
vi.mock("@/lib/query/org", () => ({ useOrgId: () => "org-1" }));
vi.mock("@/lib/bookings-reminders/actions", () => ({ saveReminders: vi.fn() }));

const SETTINGS = {
    links: "LINK" as const,
    afterFreeCancel: "FREE_UP" as const,
    showAddress: true,
    showCoach: true,
    showOwnLine: true,
    ownLine: "Bring a towel.",
    stopLink: true,
    dayBeforeChannel: "BOTH" as const,
    soonChannel: "BOTH" as const,
    endingChannel: "EMAIL" as const,
    fromHour: 7,
    untilHour: 21,
    dayBeforeClasses: true,
    dayBeforeOneToOne: true,
    soonClasses: true,
    soonOneToOne: true,
};

function make(over: Partial<ReminderSettingsView> = {}): ReminderSettingsView {
    return {
        settings: SETTINGS,
        recommended: { ...SETTINGS, ownLine: null, freeCancelHours: 12 },
        freeCancelHours: 12,
        reminders: { dayBefore: true, soon: true },
        email: { connected: true },
        whatsapp: { connected: false },
        preview: {
            business: "Ironworks",
            address: "Plot 14, Sector 29",
            coach: "Vikram",
        },
        hasServices: true,
        stats: { sent: 212, moved: 9, cancelledInTime: 14 },
        canChange: true,
        ...over,
    };
}

describe("Bookings › Reminders (DEC-314)", () => {
    it("draws the Recommended picks, the preview and the last 30 days", () => {
        view = make();
        const html = renderToStaticMarkup(<RemindersScreen />);
        expect(html).toContain("Open straight from the reminder");
        expect(html).toContain("Recommended");
        expect(html).toContain("Free up my place anyway");
        expect(html).toContain("Bring a towel.");
        expect(html).toContain("212 sent, 9 moved, 14 cancelled in time");
        expect(html).toContain(
            "WhatsApp copies wait for WhatsApp to be connected",
        );
        expect(html).not.toContain("Only the owner and admins change these");
    });

    it("Staff read it, with the one line why", () => {
        view = make({ canChange: false });
        const html = renderToStaticMarkup(<RemindersScreen />);
        expect(html).toContain(
            "Only the owner and admins change these, because they change what every member sees.",
        );
        expect(html).toContain("disabled");
    });

    it("says where reminders start when there is nothing to book", () => {
        view = make({ hasServices: false });
        expect(renderToStaticMarkup(<RemindersScreen />)).toContain(
            "Reminders start with your first class",
        );
    });
});
