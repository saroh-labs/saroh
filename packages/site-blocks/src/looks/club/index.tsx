import type { ReactNode } from "react";

import type { IronworksContext } from "../ironworks";
import { ironworksSection } from "../ironworks";
import { LOOK_KITS } from "../kit";
import { ClubCoaches } from "./coaches";
import { ClubHero } from "./hero";

export { CLUB_CSS, clubChrome, clubRoot } from "./styles";

/**
 * Club's own component for a section (DEC-317, 22 Dec 2026): its board,
 * not the house blocks dressed. The sections are the ones Ironworks draws
 * (`looks/ironworks`), under Club's class names and so its own sheet
 * (`./styles`, the board's CSS, which lays the same markup out as the
 * board does); the opening and the coaches are Club's own drawing.
 * Undefined: the house block draws the section.
 */
export function clubSection(
    type: string,
    content: unknown,
    ctx: IronworksContext,
): ReactNode | undefined {
    const kit = LOOK_KITS.club;
    if (!kit) return undefined;
    return ironworksSection(type, content, ctx, {
        kit,
        Hero: ClubHero,
        Coaches: ClubCoaches,
    });
}
