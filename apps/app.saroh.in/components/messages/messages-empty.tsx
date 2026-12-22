import { EmptyState } from "@saroh/ui/data-state";

import type { MessagesSectionId } from "./sections";
import { MESSAGES_SECTIONS } from "./sections";

/** A Messages section with nothing in it yet (DEC-306): its own words, no action. */
export function MessagesEmpty({ section }: { section: MessagesSectionId }) {
    const s = MESSAGES_SECTIONS.find((x) => x.id === section);
    if (!s) return null;
    return (
        <EmptyState
            data-ph-unmask=""
            title={s.empty.title}
            description={s.empty.description}
        />
    );
}
