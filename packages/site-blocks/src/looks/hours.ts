import type { OpeningHoursDay, Weekday } from "../lib/opening-hours";
import { clock12 } from "./words";

/** "MON" as the board says a day: "Mon". */
const short = (day: Weekday) => day.charAt(0) + day.slice(1).toLowerCase();

export interface HoursRun {
    days: string;
    hours: string;
    today: boolean;
}

/**
 * The week with neighbouring days that keep the same hours said once:
 * "Mon to Fri", "6:30 am to 9:00 pm" (Visit's table), or with the footer's
 * shorter hour. A plain module: the footer is drawn on the server.
 */
export function hoursRuns(
    week: readonly OpeningHoursDay[],
    today?: Weekday,
    hourWords: (clock: string) => string = clock12,
): HoursRun[] {
    const runs: (HoursRun & { from: Weekday; to: Weekday })[] = [];
    for (const d of week) {
        const hours = d.closed
            ? "Closed"
            : `${hourWords(d.open)} to ${hourWords(d.close)}`;
        const last = runs.at(-1);
        if (last?.hours === hours) {
            last.to = d.day;
            last.days = `${short(last.from)} to ${short(d.day)}`;
            last.today ||= d.day === today;
        } else {
            runs.push({
                from: d.day,
                to: d.day,
                days: short(d.day),
                hours,
                today: d.day === today,
            });
        }
    }
    return runs.map(({ days, hours, today: t }) => ({ days, hours, today: t }));
}
