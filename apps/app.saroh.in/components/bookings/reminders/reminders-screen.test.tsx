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
let emails: {
    key: string;
    lifecycle: string;
    blockers: { code: string }[];
} | null = null;
vi.mock("@/lib/modules/use-modules", () => ({
    useModulesScreen: () => ({ data: { modules: emails ? [emails] : [] } }),
}));
vi.mock("@/lib/bookings-reminders/actions", () => ({ saveReminders: vi.fn() }));
// The read-only line's owner name (`ReadOnlyNote`).
vi.mock("@tanstack/react-query", async (actual) => ({
    ...(await actual<typeof import("@tanstack/react-query")>()),
    useQuery: () => ({ data: { firstName: "Vikram" } }),
}));
vi.mock("@/components/emails/emails-header", () => ({
    ConnectEmailService: () => <button>Connect</button>,
}));
vi.mock("@/lib/emails/use-emails", () => ({
    useEmailDetail: () => ({ data: undefined }),
}));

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
        emails = { key: "MESSAGES", lifecycle: "ENABLED", blockers: [] };
        const html = renderToStaticMarkup(<RemindersScreen />);
        emails = null;
        expect(html).toContain('href="/messages/channels/whatsapp"');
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

    it("says one whole sentence with no free-cancel rule", () => {
        view = make({ freeCancelHours: null });
        const html = renderToStaticMarkup(<RemindersScreen />);
        expect(html).toContain("move or cancel until the class starts. A rule");
        expect(html).not.toContain("before the class starts");
    });

    it("Staff read it, with the one line why", () => {
        view = make({ canChange: false });
        const html = renderToStaticMarkup(<RemindersScreen />);
        expect(html).toContain(
            "Only the owner and admins change these, because they change what every member sees. Ask Vikram to change one.",
        );
        expect(html).toContain('data-read-only=""');
        expect(html).toContain("disabled");
    });

    it("sends the reminder switches to Emails, or to turning Emails on", () => {
        view = make();
        emails = { key: "EMAILS", lifecycle: "ENABLED", blockers: [] };
        expect(renderToStaticMarkup(<RemindersScreen />)).toContain(
            'href="/emails"',
        );
        emails = { key: "EMAILS", lifecycle: "DISABLED", blockers: [] };
        const off = renderToStaticMarkup(<RemindersScreen />);
        expect(off).toContain("Turn on Emails to change them");
        expect(off).not.toContain('href="/emails"');
        emails = {
            key: "EMAILS",
            lifecycle: "DISABLED",
            blockers: [{ code: "ROLLOUT_DISABLED" }],
        };
        expect(renderToStaticMarkup(<RemindersScreen />)).not.toContain(
            "Emails to change them",
        );
        // Where the switches are while Emails isn't offered.
        expect(renderToStaticMarkup(<RemindersScreen />)).toContain(
            'href="/settings/integrations"',
        );
        // Not read yet, or couldn't be: Emails is never named.
        emails = null;
        const unread = renderToStaticMarkup(<RemindersScreen />);
        expect(unread).toContain('href="/settings/integrations"');
        expect(unread).not.toContain('href="/emails"');
        expect(unread).not.toContain("Turn on or off in Emails");
    });

    it("says nothing about WhatsApp until Messages is offered, unless a reminder goes there", () => {
        view = make();
        emails = {
            key: "MESSAGES",
            lifecycle: "DISABLED",
            blockers: [{ code: "ROLLOUT_DISABLED" }],
        };
        expect(renderToStaticMarkup(<RemindersScreen />)).not.toContain(
            "WhatsApp",
        );
        view = make({
            settings: { ...SETTINGS, dayBeforeChannel: "WHATSAPP" },
        });
        expect(renderToStaticMarkup(<RemindersScreen />)).toContain("WhatsApp");
        // Offered but off: turned on first, never a link to a 404.
        view = make();
        emails = { key: "MESSAGES", lifecycle: "DISABLED", blockers: [] };
        const off = renderToStaticMarkup(<RemindersScreen />);
        expect(off).toContain("Turn on Messages");
        expect(off).not.toContain('href="/messages');
        emails = null;
    });

    it("warns that emails wait for an email service", () => {
        const words = "once you connect an email service";
        view = make();
        expect(renderToStaticMarkup(<RemindersScreen />)).not.toContain(words);
        view = make({ email: { connected: false } });
        expect(renderToStaticMarkup(<RemindersScreen />)).toContain(words);
    });

    it("says where reminders start when there is nothing to book", () => {
        view = make({ hasServices: false });
        expect(renderToStaticMarkup(<RemindersScreen />)).toContain(
            "Reminders start with your first class",
        );
    });
});
