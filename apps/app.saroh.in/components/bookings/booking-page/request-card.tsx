"use client";

import { Button } from "@saroh/ui/button";
import { Notice } from "@saroh/ui/notice";

import type { HeldResult } from "@/components/shared/undo/use-hold";
import { UNREACHED } from "@/lib/api/unreached";
import { useBookingSave } from "@/lib/bookings/use-bookings";
import { confirmBooking } from "@/lib/services/actions";

/** The key a held Confirm waits under, so the page reads it as confirmed. */
export const confirmKey = (id: string) => `confirm-booking:${id}`;

/**
 * A booking request (DEC-307): the customer asked for this time and is
 * told once the team decides. Confirm waits ten seconds with Undo, as
 * anything that tells a customer does; Turn down is the booking's own
 * cancel sheet. Only for who may change bookings.
 */
export function RequestCard({
    bookingId,
    first,
    held,
    send,
    onTurnDown,
}: {
    bookingId: string;
    first: string;
    /** Confirm pressed and still held. */
    held: boolean;
    send: (
        key: string,
        options: {
            soon?: string;
            description?: string;
            run: () => Promise<HeldResult>;
            sent: string;
            failed?: string;
        },
    ) => void;
    onTurnDown: () => void;
}) {
    const { save, saved } = useBookingSave();
    const who = first || "They";
    const confirm = () =>
        send(confirmKey(bookingId), {
            soon: "Confirming in 10 seconds",
            description: `${who} ${first ? "is" : "are"} told it's booked.`,
            run: async (): Promise<HeldResult> => {
                const res = await save(
                    (...org) => confirmBooking(bookingId, ...org),
                    { quiet: true },
                );
                if (!res) throw new Error(UNREACHED);
                if (!res.ok) return res;
                saved();
                return { ok: true };
            },
            sent: "Booking confirmed",
            failed: "The booking wasn't confirmed.",
        });
    return (
        // A request is someone waiting, not a fault: the calm tone.
        <Notice
            tone="neutral"
            role="note"
            data-request-card=""
            className="flex flex-wrap items-center gap-x-3 gap-y-2"
        >
            <span data-ph-unmask="" className="min-w-0 flex-[1_1_220px]">
                {held
                    ? "Confirming. Undo on the message below."
                    : `${first || "This customer"} asked for this time. They're told once you confirm it or turn it down.`}
            </span>
            {held ? null : (
                <span className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        size="sm"
                        className="coarse:min-h-11"
                        onClick={confirm}
                    >
                        Confirm
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="coarse:min-h-11"
                        onClick={onTurnDown}
                    >
                        Turn down
                    </Button>
                </span>
            )}
        </Notice>
    );
}
