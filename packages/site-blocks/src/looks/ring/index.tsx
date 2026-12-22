import type { ReactNode } from "react";

import type { IronworksContext } from "../ironworks";
import { ironworksSection } from "../ironworks";
import { LOOK_KITS } from "../kit";
import { RingCoaches } from "./coaches";
import { RingHero } from "./hero";

/**
 * Ring's own component for a section (DEC-317, 22 Dec 2026): its board,
 * not the house blocks dressed. The sections are the ones Ironworks draws
 * (`looks/ironworks`), under Ring's class names and so its own sheet
 * (`./styles`, the board's CSS); the opening and the coaches are Ring's
 * own drawing. Undefined: the house block draws the section.
 */
export function ringSection(
    type: string,
    content: unknown,
    ctx: IronworksContext,
): ReactNode | undefined {
    const kit = LOOK_KITS.ring;
    if (!kit) return undefined;
    return ironworksSection(type, content, ctx, {
        kit,
        Hero: RingHero,
        Coaches: RingCoaches,
    });
}
