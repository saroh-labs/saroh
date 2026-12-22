"use client";

import type { SiteLookId } from "@saroh/block-contract";
import { sectionFrameOf } from "@saroh/block-contract";
import type { ReactNode } from "react";
import { createContext, useContext } from "react";

import type { LookKit } from "./kit";
import { cx, IRON, LOOK_KITS } from "./kit";

const KitContext = createContext<LookKit>(IRON);

/**
 * The look the sections under it are drawn in, by its id: a server
 * component hands the id over, and the kit (its words are functions) is
 * read here.
 */
export function KitScope({
    look,
    children,
}: {
    /** Absent: the pilot's (Ironworks). */
    look?: SiteLookId;
    children: ReactNode;
}) {
    return (
        <KitContext.Provider value={(look && LOOK_KITS[look]) ?? IRON}>
            {children}
        </KitContext.Provider>
    );
}

export const useKit = () => useContext(KitContext);

/**
 * A round marker over a section, where the look counts them: its word
 * (the section's own label when it has one), the count outlined, a rule
 * to the edge. The count is the page's own (a CSS counter), so a hidden
 * section skips none.
 */
export function Round({ content }: { content: unknown }) {
    const kit = useKit();
    const label = sectionFrameOf(content).eyebrow;
    if (kit.labels) {
        // The label and its rule alone: Club's board counts nothing.
        if (kit.labelPlain) {
            return label ? (
                <p className={cx(kit, "lb iw-label")}>{label}</p>
            ) : null;
        }
        return label ? (
            <div className={cx(kit, "iw-rnd")}>
                <span className="lb">{label}</span>
                <i aria-hidden="true" />
            </div>
        ) : null;
    }
    if (!kit.rounds) return null;
    if (kit.labelOnly && !sectionFrameOf(content).eyebrow) return null;
    return (
        <div className={cx(kit, "iw-rnd")}>
            <span className="lb">
                {sectionFrameOf(content).eyebrow ?? "Round"}
            </span>
            <span className={cx(kit, "d iw-rnd-n")} aria-hidden="true" />
            <i aria-hidden="true" />
        </div>
    );
}
