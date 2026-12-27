/*
 * A class's level and discipline (DEC-318), in a module a client component
 * can import: `service.ts` is server-only.
 */

/** A class's level (DEC-318); the site's timetable says it in words. */
export const SERVICE_LEVELS = [
    "BEGINNER",
    "INTERMEDIATE",
    "ADVANCED",
    "ALL_LEVELS",
] as const;
export type ServiceLevel = (typeof SERVICE_LEVELS)[number];

export const LEVEL_WORDS: Record<ServiceLevel, string> = {
    BEGINNER: "Beginner",
    INTERMEDIATE: "Intermediate",
    ADVANCED: "Advanced",
    ALL_LEVELS: "All levels",
};

/** The longest a class's discipline can be. */
export const SERVICE_CATEGORY_MAX = 40;
