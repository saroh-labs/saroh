import type { ReactNode } from "react";

import type { IronworksContext } from "../ironworks";
import { ironworksSection } from "../ironworks";
import { PulseCoaches } from "./coaches";
import { PulseHero } from "./hero";
import { PulseClosing, PulseVisit } from "./sections";
import { PulseTimetable } from "./timetable";

/**
 * Pulse's own component for a section (DEC-317, 22 Dec 2026): its board
 * (`FD-VT-Pulse-Desk/Phone.dc.html`), not the house blocks dressed. Where
 * the board's structure is its own, the drawing is Pulse's: the opening,
 * the week, the coaches, Visit and the closing here, the batches' cards
 * and the pack in `../pieces.ts`, the footer in `../chrome.ts`. The rest
 * are the sections Ironworks draws (`looks/ironworks`), under Pulse's
 * class names and so its own sheet (`./styles`, the board's CSS).
 * Undefined: the house block draws the section.
 */
export function pulseSection(
    type: string,
    content: unknown,
    ctx: IronworksContext,
): ReactNode | undefined {
    return ironworksSection(type, content, ctx, {
        look: "pulse",
        Hero: PulseHero,
        Coaches: PulseCoaches,
        Timetable: PulseTimetable,
        Visit: PulseVisit,
        Closing: PulseClosing,
    });
}
