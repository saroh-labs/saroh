import type { ReactNode } from "react";

import type { IronworksContext } from "../ironworks";
import { ironworksSection } from "../ironworks";
import { LOOK_KITS } from "../kit";
import { PulseCoaches } from "./coaches";
import { PulseHero } from "./hero";

/**
 * Pulse's own component for a section (DEC-317, 22 Dec 2026): its board
 * (`FD-VT-Pulse-Desk/Phone.dc.html`), not the house blocks dressed. The
 * sections are the ones Ironworks draws (`looks/ironworks`), under
 * Pulse's class names and so its own sheet (`./styles`, the board's CSS);
 * the opening and the coaches are Pulse's own drawing. Undefined: the
 * house block draws the section.
 */
export function pulseSection(
    type: string,
    content: unknown,
    ctx: IronworksContext,
): ReactNode | undefined {
    const kit = LOOK_KITS.pulse;
    if (!kit) return undefined;
    return ironworksSection(type, content, ctx, {
        kit,
        Hero: PulseHero,
        Coaches: PulseCoaches,
    });
}
