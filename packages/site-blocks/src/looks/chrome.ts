import type { GymLookId } from "@saroh/block-contract";
import type { ReactNode } from "react";

import type { LookFooterProps, LookHeaderProps } from "./chrome-types";
import { ClubFooter } from "./club/footer";
import { FlowFooter } from "./flow/footer";
import { IronworksFooter } from "./ironworks/footer";
import { PulseFooter } from "./pulse/footer";
import { RingFooter } from "./ring/footer";
import { RingHeader } from "./ring/header";

export type { LookFooterProps, LookHeaderProps } from "./chrome-types";

export interface LookChrome {
    Header?: (props: LookHeaderProps) => ReactNode;
    Footer?: (props: LookFooterProps) => ReactNode;
}

export const LOOK_CHROME: Partial<Record<GymLookId, LookChrome>> = {
    club: { Footer: ClubFooter },
    flow: { Footer: FlowFooter },
    ironworks: { Footer: IronworksFooter },
    pulse: { Footer: PulseFooter },
    ring: { Header: RingHeader, Footer: RingFooter },
};
