import type { OnModuleInit } from "@nestjs/common";
import { forwardRef, Module } from "@nestjs/common";

import { OrganizationGuard } from "../../common/guards/organization.guard";
import { AuditModule } from "../audit/audit.module";
import { CapabilitiesModule } from "../capabilities/capabilities.module";
import { InvoicePdfModule } from "../invoices/invoice-pdf.module";
import { JobHandlerRegistry } from "../jobs/job-handler.registry";
import { JobsModule } from "../jobs/jobs.module";
import { OrganizationsModule } from "../organizations/organizations.module";
import { CommunicationsController } from "./communications.controller";
import { CommunicationsService } from "./communications.service";
import { CustomerEmailsController } from "./customer-emails/customer-emails.controller";
import { CustomerEmailsService } from "./customer-emails/customer-emails.service";
import { EmailEventsController } from "./email-events.controller";
import { EmailStopsController } from "./email-stops.controller";
import { EmailStopsService } from "./email-stops.service";
import { MESSAGE_SEND_TYPE, MessageSendHandler } from "./message-send.handler";
import { NoticeSettingsService } from "./notice-settings.service";
import { commsProviderFactoryProvider } from "./providers/provider.factory";

/**
 * Org communications (S6-001).
 *
 * Two halves wired together:
 *  - The READ/WRITE surface: {@link CommunicationsController} /
 *    {@link CommunicationsService} let an org connect a provider, record
 *    consent, queue messages, and read the auditable lifecycle, behind the same
 *    double-guard as the other org-scoped modules ({@link OrganizationsModule}
 *    supplies the `OrganizationContextService` that `OrganizationGuard` needs,
 *    via forwardRef).
 *  - The CONSUMER: {@link MessageSendHandler} is registered with the
 *    {@link JobHandlerRegistry} (from {@link JobsModule}) for the `message.send`
 *    job type on boot, so the durable job worker delivers each queued message
 *    via the org's connected provider. The {@link commsProviderFactoryProvider}
 *    (real email/WhatsApp adapters in prod) backs it via `COMMS_PROVIDER_FACTORY`.
 */
@Module({
    imports: [
        JobsModule,
        forwardRef(() => OrganizationsModule),
        CapabilitiesModule,
        // The settings-audit entry for a customer notice switched (DEC-174).
        AuditModule,
        // The invoice PDF the send job attaches to an invoice email (DEC-083).
        InvoicePdfModule,
    ],
    // CommunicationsController first: its `customer-emails/sender` must win
    // over Emails' `customer-emails/:key`.
    controllers: [
        CommunicationsController,
        CustomerEmailsController,
        // A customer's stop for a switchable email, no session (DEC-305).
        EmailStopsController,
        // A business's Resend delivery reports (public, signed).
        EmailEventsController,
    ],
    providers: [
        CommunicationsService,
        // The business's switches for its automatic notices (DEC-174, U1).
        NoticeSettingsService,
        // Emails: each email's words, the Look, test sends (ADR-012, U7).
        CustomerEmailsService,
        EmailStopsService,
        MessageSendHandler,
        commsProviderFactoryProvider,
        OrganizationGuard,
    ],
    // CustomerEmailsService: Messages › Automatic messages lists the same rows.
    exports: [CommunicationsService, CustomerEmailsService],
})
export class CommunicationsModule implements OnModuleInit {
    constructor(
        private readonly registry: JobHandlerRegistry,
        private readonly handler: MessageSendHandler,
    ) {}

    /** Wire the message-send consumer into the job worker at boot. */
    onModuleInit(): void {
        this.registry.register(MESSAGE_SEND_TYPE, this.handler.handle);
    }
}
