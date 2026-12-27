"use client";

import { useState } from "react";

import { IronworksBatchCards } from "../ironworks/prices";
import { useKit } from "../kit-scope";

/**
 * Flow's batches (board 5): the pilot's cards under Flow's sheet, and on a
 * phone the board's one "Or book one class" under the list in place of a
 * link a card. It opens the choice of batch (or, with one, that batch's
 * single sessions), so a phone keeps what each card's own link does.
 */
export function FlowBatchCards(
    props: Parameters<typeof IronworksBatchCards>[0],
) {
    const kit = useKit();
    const [open, setOpen] = useState(false);
    const singles = props.cards.filter((c) => c.onOne !== null);
    return (
        <>
            <IronworksBatchCards {...props} />
            {singles.length > 0 ? (
                <div className="fl-one-end">
                    <button
                        type="button"
                        className="fl-one fl-ul"
                        aria-expanded={singles.length > 1 ? open : undefined}
                        onClick={() =>
                            singles.length > 1
                                ? setOpen((was) => !was)
                                : singles[0]?.onOne?.()
                        }
                    >
                        {kit.words.bookOne}
                    </button>
                    {open ? (
                        <ul>
                            {singles.map((c) => (
                                <li key={c.id}>
                                    <button
                                        type="button"
                                        className="fl-one fl-ul"
                                        onClick={() => c.onOne?.()}
                                    >
                                        {`${c.name} · ${c.time}`}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </div>
            ) : null}
        </>
    );
}
