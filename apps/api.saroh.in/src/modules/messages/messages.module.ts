import { Module } from "@nestjs/common";

import { waGraphProvider } from "./meta/provider";
import { WA_GRAPH } from "./meta/wa-graph.port";

/**
 * Messages (DEC-306): a business's own WhatsApp, and later its other
 * channels, in one shared inbox. U0 holds the Graph port; routes arrive
 * with their units.
 */
@Module({
    providers: [waGraphProvider],
    exports: [WA_GRAPH],
})
export class MessagesModule {}
