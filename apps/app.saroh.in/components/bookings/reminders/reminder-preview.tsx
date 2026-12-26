"use client";

import { Segmented } from "@saroh/ui/segmented";
import { useState } from "react";

import { EmailPeek } from "@/components/emails/email-frame-preview";
import {
    REMINDER_EMAIL,
    reminderEmailPreview,
} from "@/lib/bookings-reminders/email-preview";
import type { ReminderSettingsView } from "@/lib/bookings-reminders/queries";
import { useEmailDetail } from "@/lib/emails/use-emails";

import { hourWords } from "./reminder-words";

/** The sample the real email is drawn with (`noticeSample`), so both agree. */
const MEMBER = "Meera";
const CLASS = "Morning class";
const AT = "10:00 am";

/**
 * What a member gets for a class tomorrow at 10:00 am, with the business's
 * choices as they stand: the email or its WhatsApp copy, which follows the
 * day-before reminder's channel. Sample words, never a real member.
 */
export function ReminderPreview({
    view,
    whatsapp,
}: {
    view: ReminderSettingsView;
    /** False where WhatsApp isn't offered: the email alone. */
    whatsapp: boolean;
}) {
    const [pv, setPv] = useState<"email" | "whatsapp">("email");
    const s = view.settings;
    // The real email in the business's look (DEC-309), while Emails reads.
    const email = reminderEmailPreview(
        useEmailDetail(REMINDER_EMAIL).data,
        view,
    );
    const business = view.preview.business || "Your business";
    const coach =
        s.showCoach && view.preview.coach ? ` with ${view.preview.coach}` : "";
    const hours = view.freeCancelHours;
    const until =
        hours === null
            ? null
            : hours === 24
              ? `${AT} today`
              : hours === 12
                ? "10:00 pm today"
                : hours === 6
                  ? "4:00 am tomorrow"
                  : "8:00 am tomorrow";
    const line = s.showOwnLine ? s.ownLine : null;
    const address = s.showAddress ? view.preview.address : null;
    const emailOff = s.dayBeforeChannel === "WHATSAPP";
    const waOff = s.dayBeforeChannel === "EMAIL";

    return (
        <section
            aria-labelledby="reminder-preview"
            className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4"
        >
            <h2
                id="reminder-preview"
                className="text-sm font-semibold"
                data-ph-unmask=""
            >
                Preview
            </h2>
            <p className="text-xs text-muted-foreground" data-ph-unmask="">
                What {MEMBER} gets for {CLASS}, tomorrow {AT}. Goes 24 hours
                before, never before {hourWords(s.fromHour)} or after{" "}
                {hourWords(s.untilHour)}.
            </p>
            {whatsapp ? (
                <Segmented
                    label="Preview"
                    block
                    value={pv}
                    onValueChange={setPv}
                    options={[
                        { value: "email", label: "Email" },
                        { value: "whatsapp", label: "WhatsApp" },
                    ]}
                />
            ) : null}
            {pv === "email" || !whatsapp ? (
                emailOff ? (
                    <p
                        className="text-sm text-muted-foreground"
                        data-ph-unmask=""
                    >
                        The day-before reminder goes on WhatsApp only. Choose
                        Email or Both to send it here too.
                    </p>
                ) : email ? (
                    <div className="flex flex-col gap-2" data-ph-mask="">
                        <p className="text-xs text-muted-foreground">
                            Subject: {email.subject}
                        </p>
                        <EmailPeek
                            html={email.html}
                            title="The day-before reminder"
                            className="h-96"
                        />
                    </div>
                ) : (
                    <div
                        className="flex flex-col gap-2 rounded-md border border-border bg-background p-3 text-sm"
                        data-ph-mask=""
                    >
                        <p className="text-xs text-muted-foreground">
                            Subject: Tomorrow, {AT}: {CLASS} at {business}
                        </p>
                        <p className="text-base font-semibold">
                            See you tomorrow, {AT}
                        </p>
                        <p>
                            Hi {MEMBER}, a reminder of your {CLASS}
                            {coach}, tomorrow at {AT}.
                            {until
                                ? ` Free to move or cancel until ${until}.`
                                : ""}
                        </p>
                        {address ? (
                            <p className="text-muted-foreground">
                                {address} ·{" "}
                                <span className="underline">Open in Maps</span>
                            </p>
                        ) : null}
                        {line ? <p>{line}</p> : null}
                        <div className="flex flex-wrap gap-2">
                            <span className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                                Move to another time
                            </span>
                            <span className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold">
                                Cancel my place
                            </span>
                        </div>
                        {s.links === "CODE" ? (
                            <p className="text-xs text-muted-foreground">
                                You will be asked for a sign-in code we send
                                you.
                            </p>
                        ) : null}
                        {until && s.afterFreeCancel === "FREE_UP" ? (
                            <p className="text-xs text-muted-foreground">
                                After {until} you can still free up your place
                                for someone waiting. The class counts as used.
                            </p>
                        ) : null}
                        <p className="border-t border-border pt-2 text-xs text-muted-foreground">
                            You get this because you booked at {business}.
                            {s.stopLink ? (
                                <>
                                    {" "}
                                    <span className="underline">
                                        Stop reminder emails
                                    </span>
                                </>
                            ) : null}
                        </p>
                    </div>
                )
            ) : waOff ? (
                <p className="text-sm text-muted-foreground" data-ph-unmask="">
                    The day-before reminder goes by email only. Choose WhatsApp
                    or Both to send it here too.
                </p>
            ) : (
                <div
                    className="flex flex-col gap-2 rounded-md bg-muted p-3 text-sm"
                    data-ph-mask=""
                >
                    <p className="rounded-md bg-background p-3">
                        Hi {MEMBER}, a reminder from {business}: your {CLASS}
                        {coach} is tomorrow at {AT}.
                        {until
                            ? ` If your plans change, you can move or cancel free until ${until}.`
                            : ""}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-center text-xs font-semibold">
                        <span className="rounded-md bg-background p-2">
                            I&apos;m coming
                        </span>
                        <span className="rounded-md bg-background p-2">
                            Can&apos;t make it
                        </span>
                    </div>
                    {!view.whatsapp.connected ? (
                        <p
                            className="text-xs text-muted-foreground"
                            data-ph-unmask=""
                        >
                            Waiting for WhatsApp to be connected.
                        </p>
                    ) : null}
                </div>
            )}
        </section>
    );
}
