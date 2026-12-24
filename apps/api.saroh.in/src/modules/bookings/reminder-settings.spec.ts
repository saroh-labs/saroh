import {
    channelSends,
    DEFAULT_REMINDER_SETTINGS,
    mergeReminderSettings,
    reminderHoursSays,
} from "./reminder-settings";

describe("reminder settings", () => {
    const base = { ...DEFAULT_REMINDER_SETTINGS };

    it("defaults to the Recommended picks", () => {
        expect(base).toMatchObject({
            links: "LINK",
            afterFreeCancel: "FREE_UP",
            dayBeforeChannel: "BOTH",
            soonChannel: "BOTH",
            endingChannel: "EMAIL",
            fromHour: 7,
            untilHour: 21,
            stopLink: true,
        });
    });

    it("merges a change and tidies the line", () => {
        const r = mergeReminderSettings(base, {
            links: "CODE",
            ownLine: "  Bring a towel  ",
        });
        expect(r).toEqual({
            settings: { ...base, links: "CODE", ownLine: "Bring a towel" },
        });
        expect(mergeReminderSettings(base, { ownLine: "  " })).toEqual({
            settings: { ...base, ownLine: null },
        });
    });

    it("refuses what isn't on offer, in words", () => {
        expect(mergeReminderSettings(base, { links: "MAGIC" })).toMatchObject({
            field: "links",
        });
        expect(mergeReminderSettings(base, { fromHour: 9 })).toMatchObject({
            field: "fromHour",
        });
        expect(mergeReminderSettings(base, { nope: true })).toMatchObject({
            field: "nope",
        });
        expect(
            mergeReminderSettings(base, { ownLine: "x".repeat(161) }),
        ).toMatchObject({ field: "ownLine" });
        expect(
            mergeReminderSettings(base, { fromHour: 6, untilHour: 22 }),
        ).toEqual({ settings: { ...base, fromHour: 6, untilHour: 22 } });
    });

    it("says the hours and the channels", () => {
        expect(reminderHoursSays(base)).toBe("Only between 7 am and 9 pm");
        expect(channelSends("WHATSAPP")).toEqual({
            email: false,
            whatsapp: true,
        });
        expect(channelSends("BOTH")).toEqual({ email: true, whatsapp: true });
    });
});
