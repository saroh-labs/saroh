/**
 * Where a business's customers pay in person, as the booking flow and the
 * account say it (plan 2026-12-07-001 KTD-11): "Pay at the salon", "Book
 * and pay at the salon". The merchant's own words from the booking rules
 * (`payInPersonPlace`), or "at the desk" when there are none — an API
 * older than the setting, or a page outside a site. Every pay-in-person
 * line goes through here; nothing else writes the default.
 */
export const PAY_IN_PERSON_DEFAULT = "at the desk";

export function payInPersonWords(place?: unknown): string {
    const words = typeof place === "string" ? place.trim() : "";
    return words || PAY_IN_PERSON_DEFAULT;
}
