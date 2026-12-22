import type { SiteLookId } from "@saroh/block-contract";
import { isGymLook, LOOKS } from "@saroh/block-contract";

import { townOf } from "./blocks/stamp";
import type { SiteContact } from "./site-footer-contact";
import { shownContact } from "./site-footer-contact";

/**
 * The town a gym look's board sets after the name's line ("STRENGTH CLUB
 * · GURUGRAM"), from the business's own address: its first place's, else
 * its one address. Null for a look whose board has none, and where the
 * business has no address: nothing is invented.
 */
export function wordmarkTown(
    dress: SiteLookId | null | undefined,
    contact: SiteContact | null | undefined,
): string | null {
    if (!isGymLook(dress) || !LOOKS[dress].display?.wordmark.town) return null;
    if (!contact) return null;
    const shown = shownContact(contact);
    return townOf(shown.places.at(0)?.address ?? shown.address);
}

/**
 * The business's name as a gym look's board draws it (DEC-317): the first
 * word as the mark and the rest as a small spaced line ("IRONWORKS
 * STRENGTH CLUB"), from the name alone, so nothing is invented; the line
 * ends on the business's town where the look's board has it and one is
 * given (`wordmarkTown`), marked so a sheet can leave it off where its
 * board does. Any other look, or a one-word name: the name as it is. The
 * look's sheet (`look-dress.ts`) sets the faces and sizes by the marks.
 */
export function Wordmark({
    name,
    dress,
    town,
}: {
    name: string;
    dress?: SiteLookId | null;
    town?: string | null;
}) {
    const said = name.trim();
    const words = said.split(/\s+/);
    const split = isGymLook(dress)
        ? LOOKS[dress].display?.wordmark.split
        : false;
    if (!split || words.length < 2) {
        return <>{said}</>;
    }
    // Flow's board: all but the last word is the mark ("Still Water").
    const at = split === "last" ? -1 : 1;
    return (
        <>
            <span data-site-wordmark="">{words.slice(0, at).join(" ")}</span>{" "}
            <span data-site-wordmark-tag="">
                {words.slice(at).join(" ")}
                {town ? (
                    <span data-site-wordmark-town="">{` · ${town}`}</span>
                ) : null}
            </span>
        </>
    );
}
