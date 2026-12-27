import type { SiteLookId } from "@saroh/block-contract";

import {
    ClubBatchCards,
    ClubBatchesHead,
    ClubPacks,
    ClubPlans,
} from "./club/prices";
import { FlowBatchCards } from "./flow/batches";
import type {
    IronworksBatchCards,
    IronworksBatchesHead,
    IronworksPacks,
    IronworksPlans,
} from "./ironworks/prices";
import { PulseBatchCards, PulsePacks } from "./pulse/prices";

/**
 * The plans, class packs and batches a look lays out its own way (DEC-317).
 * Their blocks (`blocks/plans.tsx`, `blocks/packs.tsx`,
 * `batches/batches-section.tsx`) keep the reads, the sign-in and the pay
 * sheets and hand the same props to whichever component is named here;
 * with none, the pilot's (`ironworks/prices.tsx`) under the look's class
 * names. A look whose board lays one out differently names its own.
 */
export interface LookPieces {
    Plans?: typeof IronworksPlans;
    Packs?: typeof IronworksPacks;
    BatchesHead?: typeof IronworksBatchesHead;
    BatchCards?: typeof IronworksBatchCards;
}

export const LOOK_PIECES: Partial<Record<SiteLookId, LookPieces>> = {
    flow: { BatchCards: FlowBatchCards },
    club: {
        Plans: ClubPlans,
        Packs: ClubPacks,
        BatchesHead: ClubBatchesHead,
        BatchCards: ClubBatchCards,
    },
    pulse: { Packs: PulsePacks, BatchCards: PulseBatchCards },
};
