import type { Provider } from "@nestjs/common";
import { Logger } from "@nestjs/common";

import { declaredNodeEnv, env } from "../../../env";
import { socialFakeAllowed } from "../../social/meta/provider";
import { fakeWaGraph } from "./fake-wa-graph";
import { WaGraphClient } from "./wa-graph.client";
import type { WaGraphPort } from "./wa-graph.port";
import { WA_GRAPH } from "./wa-graph.port";

const logger = new Logger("WaGraph");

/**
 * WhatsApp's Graph for this instance: the in-memory fake under
 * `MESSAGES_FAKE=1` in a test run (the same rule as `SOCIAL_FAKE`), else
 * the real client, at `META_GRAPH_BASE_URL` when a test sets one.
 */
export function createWaGraph(): WaGraphPort {
    if (
        socialFakeAllowed(env.MESSAGES_FAKE, {
            nodeEnvs: [declaredNodeEnv, env.NODE_ENV],
            ci: env.CI,
        })
    ) {
        logger.warn(
            "wa_graph_fake: Messages runs on an in-memory WhatsApp, never Meta (MESSAGES_FAKE, test only)",
        );
        return fakeWaGraph;
    }
    return new WaGraphClient(
        env.META_APP_ID && env.META_APP_SECRET
            ? { appId: env.META_APP_ID, appSecret: env.META_APP_SECRET }
            : null,
        ...(env.META_GRAPH_BASE_URL
            ? [env.META_GRAPH_BASE_URL.replace(/\/$/, "")]
            : []),
    );
}

/** Nest provider exposing the port under {@link WA_GRAPH}. */
export const waGraphProvider: Provider = {
    provide: WA_GRAPH,
    useFactory: createWaGraph,
};
