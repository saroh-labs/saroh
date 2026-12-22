import type { SiteLookId } from "@saroh/block-contract";
import { isGymLook, LOOKS } from "@saroh/block-contract";

/**
 * The business's name as a gym look's board draws it (DEC-317): the first
 * word as the mark and the rest as a small spaced line ("IRONWORKS
 * STRENGTH CLUB"), from the name alone, so nothing is invented. Any other
 * look, or a one-word name: the name as it is. The look's sheet
 * (`look-dress.ts`) sets the faces and sizes by the marks.
 */
export function Wordmark({
    name,
    dress,
}: {
    name: string;
    dress?: SiteLookId | null;
}) {
    const said = name.trim();
    const words = said.split(/\s+/);
    if (
        !isGymLook(dress) ||
        !LOOKS[dress].display?.wordmark.split ||
        words.length < 2
    ) {
        return <>{said}</>;
    }
    // Flow's board: all but the last word is the mark ("Still Water").
    const at = LOOKS[dress].display?.wordmark.split === "last" ? -1 : 1;
    return (
        <>
            <span data-site-wordmark="">{words.slice(0, at).join(" ")}</span>{" "}
            <span data-site-wordmark-tag="">{words.slice(at).join(" ")}</span>
        </>
    );
}
