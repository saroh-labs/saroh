/**
 * A class's level, as its service says it (DEC-318); null is not said. The
 * site's timetable shows it in words.
 */
export const SERVICE_LEVELS = [
    "BEGINNER",
    "INTERMEDIATE",
    "ADVANCED",
    "ALL_LEVELS",
] as const;
export type ServiceLevel = (typeof SERVICE_LEVELS)[number];

/** The level as a public read serves it: one of the four, else null. */
export function levelOf(level: string | null): ServiceLevel | null {
    return (SERVICE_LEVELS as readonly string[]).includes(level ?? "")
        ? (level as ServiceLevel)
        : null;
}

/** A class's discipline ("Strength"), in the business's own words. */
export const SERVICE_CATEGORY_MAX = 40;

/** The discipline as kept: trimmed; blank is none. */
export function categoryOf(category: string | null | undefined): string | null {
    return category?.trim() ? category.trim() : null;
}
