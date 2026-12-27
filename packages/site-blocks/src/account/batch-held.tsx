"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type {
    BatchLeft,
    BatchTaken,
    MemberBatches,
    MemberBatchStanding,
} from "../batches/model";
import { heldUntilWords, leaveWords, leftWords } from "../batches/model";
import type { Result } from "../booking-flow/api";
import { ordinal } from "../booking-flow/waitlist";
import { ACCOUNT_TAB_HREF } from "./hrefs";
import {
    AccountCard,
    AccountRow,
    smallButton,
    smallPrimaryButton,
    Tag,
} from "./parts";

/**
 * A freed place in a batch held for the member (DEC-315, the business's
 * "Email the next person and hold it for 12 hours"): the email leads here.
 * "Take my place" makes it theirs and books their classes; left alone it
 * goes to the next person when the hold ends. A place in line shows here,
 * with the way to leave it, and so does a batch that books no class any
 * more: what paid has ended, or none of the days joined for still run.
 * Draws nothing with none of these.
 */
export function BatchHeldPlaces({
    standing,
    take,
    leave,
    now,
}: {
    standing: MemberBatches | null;
    take: (batchId: string) => Promise<Result<BatchTaken>>;
    /** Leave a waitlist or a batch; absent: no Leave. */
    leave?: (batchId: string) => Promise<Result<BatchLeft>>;
    /** When the page was drawn (ISO), so a lapsed hold isn't offered. */
    now: string;
}) {
    const router = useRouter();
    const [busy, setBusy] = useState<string | null>(null);
    const [taken, setTaken] = useState<Record<string, BatchTaken>>({});
    // What leaving led to, by batch.
    const [left, setLeft] = useState<Record<string, string>>({});
    const [problem, setProblem] = useState<string | null>(null);
    const at = Date.parse(now);
    const held = (standing?.batches ?? []).flatMap((b) =>
        b.offeredUntil &&
        Date.parse(b.offeredUntil) > at &&
        !(b.batchId in taken)
            ? [{ ...b, until: b.offeredUntil }]
            : [],
    );
    const answers = Array.from(new Set(Object.values(taken).map(takenWords)));
    const rest = (standing?.batches ?? []).filter((b) => !(b.batchId in left));
    const waiting = rest.filter((b) => !b.joined && b.position !== null);
    const noDays = rest.filter(
        (b) => b.joined?.status === "ACTIVE" && b.joined.days.length === 0,
    );
    const unpaid = rest.filter(
        (b) => b.joined?.needsCredit && !noDays.includes(b),
    );
    answers.push(...Array.from(new Set(Object.values(left))));
    const place = held.length + Object.keys(taken).length > 0;
    if (
        held.length +
            answers.length +
            waiting.length +
            noDays.length +
            unpaid.length ===
        0
    )
        return null;

    async function leavePlace(b: MemberBatchStanding) {
        if (busy || !leave) return;
        setBusy(b.batchId);
        setProblem(null);
        const r = await leave(b.batchId);
        setBusy(null);
        if (!r.ok) {
            setProblem(r.message);
            return;
        }
        const words = leftWords(
            r.value.was ?? b.joined?.status ?? "WAITING",
            r.value.keptUntil,
            b.timezone ?? "UTC",
        );
        setLeft((l) => ({ ...l, [b.batchId]: words }));
        router.refresh();
    }

    const leaveButton = (b: MemberBatchStanding) => {
        if (!leave) return undefined;
        const name = b.name ?? "your batch";
        const words = leaveWords(b.joined?.status ?? "WAITING", name);
        return (
            <button
                type="button"
                className={smallButton}
                disabled={busy !== null}
                aria-label={
                    b.joined
                        ? `${words.leave}: ${name}`
                        : `${words.leave} for ${name}`
                }
                onClick={() => void leavePlace(b)}
            >
                {busy === b.batchId ? "Leaving…" : words.leave}
            </button>
        );
    };

    async function takePlace(batchId: string) {
        if (busy) return;
        setBusy(batchId);
        setProblem(null);
        const r = await take(batchId);
        setBusy(null);
        if (!r.ok) {
            setProblem(r.message);
            return;
        }
        setTaken((t) => ({ ...t, [batchId]: r.value }));
        router.refresh();
    }

    return (
        <AccountCard
            labelledBy="account-batch-held"
            title={place ? "A place is held for you" : "Your batches"}
            needsYou={held.length + unpaid.length + noDays.length > 0}
        >
            {answers.map((words) => (
                <p
                    key={words}
                    role="status"
                    className="text-site-body mt-1.5 text-[15px]"
                >
                    {words}
                </p>
            ))}
            {problem ? (
                <p role="alert" className="mt-1.5 text-[15px] font-semibold">
                    {problem}
                </p>
            ) : null}
            {held.map((b) => (
                <AccountRow
                    key={b.batchId}
                    title={b.name ?? "Your batch"}
                    sub={`Held until ${heldUntilWords(b.until, b.timezone ?? "UTC")}. If you don't take it, it goes to the next person.`}
                    tag={<Tag tone="accent">Held for you</Tag>}
                    actions={
                        <button
                            type="button"
                            className={smallPrimaryButton}
                            aria-disabled={busy !== null}
                            onClick={() => void takePlace(b.batchId)}
                        >
                            {busy === b.batchId
                                ? "Taking your place…"
                                : "Take my place"}
                        </button>
                    }
                />
            ))}
            {waiting.map((b) => (
                <AccountRow
                    key={b.batchId}
                    title={b.name ?? "Your batch"}
                    sub={`You're on the waitlist, ${ordinal(b.position ?? 1)} in line.`}
                    tag={<Tag tone="quiet">In line</Tag>}
                    actions={leaveButton(b)}
                />
            ))}
            {noDays.map((b) => (
                <AccountRow
                    key={b.batchId}
                    title={b.name ?? "Your batch"}
                    sub="The days you joined for no longer run, so no new class is booked."
                    actions={leaveButton(b)}
                />
            ))}
            {unpaid.map((b) => (
                <AccountRow
                    key={b.batchId}
                    title={b.name ?? "Your batch"}
                    sub="The membership or pack you joined with has ended, so no new class is booked."
                    actions={
                        <a href={ACCOUNT_TAB_HREF.plan} className={smallButton}>
                            See your plan
                        </a>
                    }
                />
            ))}
        </AccountCard>
    );
}

/** What taking the place led to, never more than happened. */
function takenWords(t: BatchTaken): string {
    if (t.status === "PENDING") {
        return "You asked for the place. No class is booked until the business says yes.";
    }
    return t.booked > 0
        ? "It's yours. Your classes are booked."
        : "It's yours. No class is booked yet: each one is booked as its date opens.";
}
