import { previewMessage } from "@/lib/emails/preview";
import type { EmailDetail } from "@/lib/emails/queries";

import type { ReminderSettingsView } from "./queries";

/** The Emails row of the day-before reminder (`customer-emails/kinds.ts`). */
export const REMINDER_EMAIL = "REMINDER_DAY_BEFORE";
const MESSAGE = "BOOKING_REMINDER";

/**
 * The day-before reminder as a member gets it (DEC-309): the business's own
 * words and look from Emails, rendered as a send renders it, with the
 * sample details following the reminder's choices as the API words them
 * (the free-cancel rule, the coach, the address, the business's own line).
 * Null when the email can't be read: the screen then draws its
 * own sketch.
 */
export function reminderEmailPreview(
    detail: EmailDetail | undefined,
    view: ReminderSettingsView,
): { subject: string; html: string } | null {
    const message = detail?.messages.find((m) => m.key === MESSAGE);
    if (!detail || !message) return null;
    const own = view.preview.details ?? {};
    const shaped = {
        ...message,
        details: message.details.map((d) =>
            d.key in own ? { ...d, sample: own[d.key] ?? "" } : d,
        ),
    };
    // What goes out: the published look, else Saroh's default.
    const look = detail.look.published ?? detail.look.default;
    return previewMessage(
        detail,
        shaped,
        look,
        view.preview.business || "Your business",
    );
}
