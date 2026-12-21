import type { PublicBatch, PublicBatches } from "./model";

/** A made-up gym's four batches (the boards'), for the catalog and gallery. */
function batch(
    id: string,
    name: string,
    startMinute: number,
    days: number[],
    staffName: string,
    durationMinutes: number,
    placesLeft: number,
): PublicBatch {
    return {
        id,
        name,
        serviceId: `sample-${id}`,
        serviceName: name,
        durationMinutes,
        days,
        startMinute,
        staffName,
        places: 12,
        placesLeft,
        full: placesLeft === 0,
        priceCents: null,
        currency: "INR",
        gst: null,
        pickDays: true,
        approval: false,
        openForSingles: true,
        singles: [],
    };
}

export const SAMPLE_BATCHES: PublicBatches = {
    // Times are the batches' own minutes; no class dates are drawn.
    timezone: "UTC",
    packs: "NEXT",
    skipHours: 12,
    batches: [
        batch(
            "morning",
            "Morning strength",
            390,
            [1, 2, 3, 4, 5],
            "Coach Vikram",
            60,
            4,
        ),
        batch("lunch", "Lunch HIIT", 780, [1, 3, 5], "Coach Arjun", 45, 2),
        batch(
            "evening",
            "Evening powerlifting",
            1140,
            [2, 4],
            "Coach Meera",
            60,
            0,
        ),
        batch(
            "weekend",
            "Weekend mobility",
            540,
            [6, 0],
            "Coach Harpreet",
            45,
            7,
        ),
    ],
};
