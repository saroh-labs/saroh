/**
 * One booking as a calendar file (`.ics`, RFC 5545), for "Add to calendar"
 * in the account (plan 2026-12-07-001 U13). Pure: the route reads the
 * booking and hands its facts here.
 *
 * Every TEXT value is escaped (`\`, `;`, `,` and new lines), so nothing a
 * business typed into a service's name can start a property or an event of
 * its own; every line is folded at 75 octets, never inside a character.
 */

export interface CalendarEvent {
    /** Unique for the booking: the same booking replaces itself on import. */
    uid: string;
    title: string;
    startAt: string;
    endAt: string;
    /** "With Asha", the business's name… one per line. */
    description: string[];
    /** The address, or "Video call"; null: none. */
    location: string | null;
    /** The booking's own page. */
    url: string | null;
}

/** A TEXT value, escaped (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
    return value
        .replace(/\\/g, "\\\\")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,")
        .replace(/\r\n|\r|\n/g, "\\n");
}

const encoder = new TextEncoder();

/** One content line, folded at 75 octets (RFC 5545 §3.1). */
export function foldLine(line: string): string {
    const parts: string[] = [];
    let current = "";
    let octets = 0;
    // The first line holds 75 octets; each one after it, a space and 74.
    let room = 75;
    for (const char of line) {
        const size = encoder.encode(char).length;
        if (octets + size > room) {
            parts.push(current);
            current = "";
            octets = 0;
            room = 74;
        }
        current += char;
        octets += size;
    }
    parts.push(current);
    return parts.join("\r\n ");
}

/** "20261213T053000Z". */
function utc(iso: string): string {
    return new Date(iso)
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "");
}

/** A URI value is not TEXT: only line breaks are taken out of it. */
const uri = (value: string) => value.replace(/[\r\n]/g, "");

export function calendarFile(event: CalendarEvent, now: Date): string {
    const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Saroh//Account//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        `UID:${escapeText(event.uid)}`,
        `DTSTAMP:${utc(now.toISOString())}`,
        `DTSTART:${utc(event.startAt)}`,
        `DTEND:${utc(event.endAt)}`,
        `SUMMARY:${escapeText(event.title)}`,
        ...(event.description.length > 0
            ? [`DESCRIPTION:${escapeText(event.description.join("\n"))}`]
            : []),
        ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
        ...(event.url ? [`URL:${uri(event.url)}`] : []),
        "END:VEVENT",
        "END:VCALENDAR",
    ];
    return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
