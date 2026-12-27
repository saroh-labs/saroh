import type { ReactNode } from "react";

import type { IronworksContext } from "../ironworks";
import { ironworksSection } from "../ironworks";
import { ClubHero } from "./hero";
import {
    ClubClosing,
    ClubCoaches,
    ClubFaq,
    ClubFirstVisit,
    ClubFloors,
    ClubMembers,
    ClubNumbers,
    ClubRoom,
    ClubVisit,
} from "./sections";
import { ClubTimetable } from "./timetable";

export { CLUB_CSS, clubChrome, clubRoot } from "./styles";

/**
 * Club's own component for a section (DEC-317): its board, not the house
 * blocks dressed and not the pilot's markup under other names. Every
 * section the board draws is Club's own drawing (`./sections`,
 * `./timetable`, `./hero`), on the reads and behaviour the looks share
 * (`../ironworks/data`, `../week`, `useVisitPlace`); the plans, packs and
 * batches are laid out by `./prices` inside their own blocks
 * (`../pieces`). Undefined: the house block draws the section.
 */
export function clubSection(
    type: string,
    content: unknown,
    ctx: IronworksContext,
): ReactNode | undefined {
    return ironworksSection(type, content, ctx, {
        look: "club",
        Hero: ClubHero,
        Coaches: ClubCoaches,
        FirstClass: ClubFirstVisit,
        Numbers: ClubNumbers,
        Classes: ClubFloors,
        Timetable: ClubTimetable,
        Gallery: ClubRoom,
        Members: ClubMembers,
        Visit: ClubVisit,
        Faq: ClubFaq,
        Closing: ClubClosing,
    });
}
