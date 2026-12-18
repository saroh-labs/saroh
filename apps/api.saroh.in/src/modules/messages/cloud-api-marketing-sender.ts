import type { MarketingSender } from "./marketing-sender.port";
import type { WaGraphPort, WaTemplateSend } from "./meta/wa-graph.port";

/**
 * Broadcasts on the standard Cloud API (WA18): the same template send as
 * any other. Meta's Marketing Messages API, when it comes, is a second
 * `MarketingSender` in its place.
 */
export class CloudApiMarketingSender implements MarketingSender {
    constructor(private readonly graph: WaGraphPort) {}

    send(
        phoneNumberId: string,
        token: string,
        send: WaTemplateSend,
    ): Promise<{ messageId: string }> {
        return this.graph.sendTemplate(phoneNumberId, token, send);
    }
}
