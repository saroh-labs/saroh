"use client";

import type { LookId } from "@saroh/block-contract";

import { cn } from "../../lib/utils";
import { bookStyles } from "../look-styles";
import type { FrameBarProps, FrameProps } from "./frame-parts";
import {
    ActionButton,
    BackButton,
    BarContent,
    BarError,
    CloseButton,
    Progress,
    useFrameEscape,
} from "./frame-parts";

/**
 * Board C, "two columns with your booking" (FTB-BookFlow, plan U11): the
 * booking frame for every look, and for Classic through `bookStyles()`.
 * Grown from Live's sheets (DEC-172, VB08), so it keeps its name.
 *
 * - On a desk: Back, the business's name and Close across the top, a
 *   hairline per step; the steps already answered (What, When, …, each
 *   with Change) above the step's line ("Step 2 of 4: When") and its
 *   question; "Your booking" beside them, filling as each step is
 *   answered, the price never hidden, and the step's button under it (a
 *   hint in its place while there is nothing to go on with).
 * - On a phone: one question a screen. Back, "Step 2 of 4: When" and
 *   Close; the choices so far as chips; the question; and the step's
 *   button in the one bar fixed at the thumb, drawn only once there is
 *   something to go on with.
 *
 * Both are drawn and CSS shows one (`max-[699px]:` / `min-[700px]:`),
 * never a width read in script. Escape and Close leave the booking.
 */
const SEGMENT = "h-1 rounded-[2px]";
/** The question: the look's own heading face, set left beside the card. */
const TITLE = "[&>h2]:text-left";

export function SheetsFrame(props: FrameProps) {
    const {
        look,
        business,
        label,
        countText,
        count,
        stepName,
        onBack,
        onClose,
        top,
        heading,
        children,
        bar,
        earlier,
        note,
    } = props;
    useFrameEscape(onClose);
    const shape = bookStyles(look);
    const where = countText
        ? stepName
            ? `${countText}: ${stepName}`
            : countText
        : null;
    return (
        <div
            data-booking-frame="sheets"
            style={shape.pill}
            className="bg-site-bg text-site-fg max-[699px]:min-h-[100dvh]"
        >
            {/* The phone's head. */}
            <div className="pb-1 min-[700px]:hidden">
                <div className="border-site-border grid h-14 grid-cols-[44px_minmax(0,1fr)_44px] items-center border-b px-3">
                    {onBack ? (
                        <BackButton onBack={onBack} icon={shape.icon} />
                    ) : (
                        <span aria-hidden="true" />
                    )}
                    <p className="truncate text-center text-[14.5px] font-semibold">
                        {where ?? label}
                    </p>
                    <CloseButton onClose={onClose} icon={shape.icon} />
                </div>
                {count ? (
                    <Progress
                        count={count}
                        className="mt-3 gap-1 px-5"
                        segment={SEGMENT}
                        done="bg-site-accent"
                    />
                ) : null}
            </div>
            {/* The desk's head. */}
            <div className="max-[699px]:hidden">
                <div className="border-site-border flex h-[72px] items-center gap-4 border-b px-10">
                    <div className="flex flex-1">
                        {onBack ? (
                            <BackButton
                                onBack={onBack}
                                icon={shape.icon}
                                withWord
                            />
                        ) : null}
                    </div>
                    <p className="font-site-heading truncate text-[22px]">
                        {business}
                    </p>
                    <div className="flex flex-1 justify-end">
                        <CloseButton
                            onClose={onClose}
                            icon={shape.icon}
                            withWord
                        />
                    </div>
                </div>
                {count ? (
                    <Progress
                        count={count}
                        className="mt-5 gap-1 px-10"
                        segment={SEGMENT}
                        done="bg-site-accent"
                    />
                ) : null}
            </div>

            <div
                style={shape.radii}
                className={cn(
                    "mx-auto grid max-w-[1200px] px-5 pt-5 min-[700px]:gap-16 min-[700px]:px-10 min-[700px]:pb-16 min-[700px]:pt-10",
                    bar
                        ? "min-[700px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
                        : "min-[700px]:max-w-[760px]",
                    bar?.action ? "pb-40" : "pb-16",
                )}
            >
                <div data-site-fade="" className="grid min-w-0 content-start">
                    {note ? <div className="mb-4">{note}</div> : null}
                    {earlier ? (
                        <div className="mb-6 max-[699px]:hidden">{earlier}</div>
                    ) : null}
                    {top ? (
                        <div className="mb-4 min-[700px]:hidden">{top}</div>
                    ) : null}
                    {where ? (
                        <p className="text-site-muted mb-3 text-[15px] max-[699px]:hidden">
                            {where}
                        </p>
                    ) : null}
                    <div className={TITLE}>{heading}</div>
                    <div className="mt-6">{children}</div>
                </div>
                {bar ? <BookingCard bar={bar} look={look} /> : null}
            </div>
            {bar?.action ? (
                <div
                    data-booking-bar=""
                    className="bg-site-bg border-site-border fixed inset-x-0 bottom-[var(--site-consent-offset,0px)] z-50 border-t px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3 min-[700px]:hidden"
                >
                    <BarContent
                        // The button says the price ("Continue · ₹500");
                        // one that doesn't ("Confirm booking") leaves it
                        // here, so the price, or Free, is never hidden.
                        bar={{
                            ...bar,
                            price: bar.action.label.includes(bar.price)
                                ? ""
                                : bar.price,
                        }}
                        look={look}
                        stack
                    />
                </div>
            ) : null}
        </div>
    );
}

/**
 * "Your booking" on a desk (board C `.sumc`): the rows so far, the total
 * with its GST, and the step's one button, or what to do to go on.
 */
function BookingCard({ bar, look }: { bar: FrameBarProps; look?: LookId }) {
    const { rows = [], total, gst, hint, action } = bar;
    return (
        <aside
            aria-label="Your booking"
            className="bg-site-surface border-site-border rounded-site-s sticky top-6 grid content-start gap-4 self-start border p-7 max-[699px]:hidden"
        >
            <p className="font-site-heading text-[24px] leading-tight">
                Your booking
            </p>
            {rows.length > 0 ? (
                <dl className="grid gap-3">
                    {rows.map(([k, v]) => (
                        <div
                            key={k}
                            className="flex justify-between gap-4 text-[16px]"
                        >
                            <dt className="text-site-muted shrink-0">{k}</dt>
                            <dd className="min-w-0 text-right [overflow-wrap:anywhere]">
                                {v}
                            </dd>
                        </div>
                    ))}
                </dl>
            ) : null}
            {total ? (
                <p className="border-site-border flex justify-between gap-4 border-t pt-4 text-[18px] font-semibold">
                    <span>{total.label}</span>
                    <span className="tabular-nums">{total.amount}</span>
                </p>
            ) : null}
            {gst ? <p className="text-site-muted text-[14px]">{gst}</p> : null}
            {bar.status ? (
                <p
                    role="status"
                    className="text-site-fg text-[14px] font-medium"
                >
                    {bar.status}
                </p>
            ) : null}
            <BarError text={bar.error} />
            {action ? (
                <ActionButton action={action} look={look} className="w-full" />
            ) : hint ? (
                <p className="text-site-muted text-[15px]">{hint}</p>
            ) : null}
        </aside>
    );
}
