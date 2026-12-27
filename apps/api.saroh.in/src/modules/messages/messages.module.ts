import type { OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Module } from "@nestjs/common";

import { env } from "../../env";
import { JobHandlerRegistry } from "../jobs/job-handler.registry";
import { JobsModule } from "../jobs/jobs.module";
import { waGraphProvider } from "./meta/provider";
import { WA_GRAPH } from "./meta/wa-graph.port";
import {
    MESSAGES_WEBHOOK_TYPE,
    MessagesWebhookApplyHandler,
} from "./webhook/apply.handler";
import {
    INBOX_RETENTION_TYPE,
    InboxRetentionJob,
} from "./webhook/inbox-retention.job";

import { CapabilitiesModule } from "../capabilities/capabilities.module";
import { CommunicationsModule } from "../communications/communications.module";
import { OrganizationContextModule } from "../organizations/organization-context.module";
import { AutomaticMessagesController } from "./automatic/automatic.controller";
import { AutomaticMessagesService } from "./automatic/automatic.service";
import { BroadcastsController } from "./broadcasts/broadcasts.controller";
import { BroadcastsService } from "./broadcasts/broadcasts.service";
import {
    BroadcastFanOutHandler,
    MESSAGES_BROADCAST_TYPE,
} from "./broadcasts/fan-out.handler";
import { CloudApiMarketingSender } from "./cloud-api-marketing-sender";
import {
    HEALTH_REFRESH_TYPE,
    HealthRefreshJob,
} from "./health/health-refresh.job";
import { WhatsAppHealthService } from "./health/health.service";
import { ConversationLinkController } from "./inbox/conversation-link.controller";
import { ConversationLinkService } from "./inbox/conversation-link.service";
import { InboxController } from "./inbox/inbox.controller";
import { InboxService } from "./inbox/inbox.service";
import { MARKETING_SENDER } from "./marketing-sender.port";
import type { WaGraphPort } from "./meta/wa-graph.port";
import {
    UNANSWERED_ALERT_TYPE,
    UnansweredAlertJob,
} from "./routing/unanswered-alert.job";
import { MESSAGES_SEND_TYPE, MessagesSendHandler } from "./send/send.job";
import { MessagesSettingsController } from "./settings/messages-settings.controller";
import { MessagesSettingsService } from "./settings/messages-settings.service";
import { TemplatesController } from "./templates/templates.controller";
import { TemplatesService } from "./templates/templates.service";
import { PublicWebchatController } from "./webchat/public-webchat.controller";
import { WebchatController } from "./webchat/webchat.controller";
import { WebchatService } from "./webchat/webchat.service";
import { WhatsAppConnectController } from "./whatsapp/connect.controller";
import { WhatsAppConnectService } from "./whatsapp/connect.service";

/** How often a stopped inbox sweep chain is looked for and restarted. */
const CHAIN_CHECK_MS = 6 * 60 * 60 * 1000;

/**
 * Messages (DEC-306): a business's own WhatsApp, and later its other
 * channels, in one shared inbox. Holds the Graph port and the webhook
 * pipeline (U1: the stored changes' job and their 7-day sweep); routes
 * arrive with their units.
 */
@Module({
    imports: [
        JobsModule,
        OrganizationContextModule,
        CapabilitiesModule,
        // Emails' rows, for Automatic messages (U7).
        CommunicationsModule,
    ],
    controllers: [
        TemplatesController,
        WhatsAppConnectController,
        MessagesSettingsController,
        InboxController,
        AutomaticMessagesController,
        ConversationLinkController,
        BroadcastsController,
        WebchatController,
        PublicWebchatController,
    ],
    providers: [
        waGraphProvider,
        TemplatesService,
        WhatsAppConnectService,
        MessagesSettingsService,
        ConversationLinkService,
        MessagesWebhookApplyHandler,
        InboxRetentionJob,
        InboxService,
        HealthRefreshJob,
        WhatsAppHealthService,
        AutomaticMessagesService,
        MessagesSendHandler,
        BroadcastsService,
        BroadcastFanOutHandler,
        WebchatService,
        UnansweredAlertJob,
        {
            provide: MARKETING_SENDER,
            useFactory: (graph: WaGraphPort) =>
                new CloudApiMarketingSender(graph),
            inject: [WA_GRAPH],
        },
    ],
    exports: [WA_GRAPH],
})
export class MessagesModule implements OnModuleInit, OnModuleDestroy {
    private chainCheck?: ReturnType<typeof setInterval>;

    constructor(
        private readonly registry: JobHandlerRegistry,
        private readonly apply: MessagesWebhookApplyHandler,
        private readonly retention: InboxRetentionJob,
        private readonly send: MessagesSendHandler,
        private readonly fanOut: BroadcastFanOutHandler,
        private readonly healthRefresh: HealthRefreshJob,
        private readonly unanswered: UnansweredAlertJob,
    ) {}

    async onModuleInit(): Promise<void> {
        this.registry.register(MESSAGES_WEBHOOK_TYPE, this.apply.handle);
        this.registry.register(INBOX_RETENTION_TYPE, this.retention.handle);
        this.registry.register(MESSAGES_SEND_TYPE, this.send.handle);
        this.registry.register(MESSAGES_BROADCAST_TYPE, this.fanOut.handle);
        this.registry.register(HEALTH_REFRESH_TYPE, this.healthRefresh.handle);
        this.registry.register(UNANSWERED_ALERT_TYPE, this.unanswered.handle);
        if (env.NODE_ENV === "test") return;
        await this.retention.ensureScheduled();
        await this.healthRefresh.ensureScheduled();
        this.chainCheck = setInterval(() => {
            void this.retention.ensureScheduled();
            void this.healthRefresh.ensureScheduled();
        }, CHAIN_CHECK_MS);
        this.chainCheck.unref();
    }

    onModuleDestroy(): void {
        if (this.chainCheck) clearInterval(this.chainCheck);
    }
}
