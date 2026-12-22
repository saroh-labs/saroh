"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { MemberBatches } from "../batches/model";
import { heldUntilWords } from "../batches/model";
import type { Result } from "../booking-flow/api";
import { AccountCard, AccountRow, smallPrimaryButton, Tag } from "./parts";

/**
 * A freed place in a batch held for the member (DEC-315, the business's
 * "Email the next person and hold it for 12 hours"): the email leads here.
 * "Take my place" makes it theirs and books their classes; left alone it
 * goes to the next person when the hold ends. Draws nothing with no hold.
 */
export function BatchHeldPlaces({
    standing,
    take,
    now,
}: {
    standing: MemberBatches | null;
    take: (batchId: string) => Promise<Result<{ booked: number }>>;
    /** When the page was drawn (ISO), so a lapsed hold isn't offered. */
    now: string;
}) {
    const router = useRouter();
    const [busy, setBusy] = useState<string | null>(null);
    const [taken, setTaken] = useState<string[]>([]);
    const [problem, setProblem] = useState<string | null>(null);
    const at = Date.parse(now);
    const held = (standing?.batches ?? []).flatMap((b) =>
        b.offeredUntil &&
        Date.parse(b.offeredUntil) > at &&
        !taken.includes(b.batchId)
            ? [{ ...b, until: b.offeredUntil }]
            : [],
    );
    if (held.length === 0 && taken.length === 0) return null;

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
        setTaken((t) => [...t, batchId]);
        router.refresh();
    }

    return (
        <AccountCard
            labelledBy="account-batch-held"
            title="A place is held for you"
            needsYou={held.length > 0}
        >
            {taken.length > 0 ? (
                <p role="status" className="text-site-body mt-1.5 text-[15px]">
                    It&apos;s yours. Your classes are booked.
                </p>
            ) : null}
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
        </AccountCard>
    );
}
