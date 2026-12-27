import type { OnModuleInit } from "@nestjs/common";
import { forwardRef, Module } from "@nestjs/common";

import { BookingsModule } from "../bookings/bookings.module";
import { CapabilitiesModule } from "../capabilities/capabilities.module";
import { JobHandlerRegistry } from "../jobs/job-handler.registry";
import { JobsModule } from "../jobs/jobs.module";
import { OrganizationsModule } from "../organizations/organizations.module";
import { SiteAccountsModule } from "../site-accounts/site-accounts.module";
import {
    CHECK_IN_OWNER_TYPE,
    CHECK_IN_SUMMARY_TYPE,
    CheckInOwnerHandler,
    CheckInSummaryHandler,
} from "./check-in-notices";
import { CheckInController } from "./check-in.controller";
import { CheckInService } from "./check-in.service";
import { PublicCheckInController } from "./public-check-in.controller";

/** QR check-in and visits (DEC-313). */
@Module({
    imports: [
        BookingsModule,
        SiteAccountsModule,
        CapabilitiesModule,
        JobsModule,
        forwardRef(() => OrganizationsModule),
    ],
    controllers: [CheckInController, PublicCheckInController],
    providers: [CheckInService, CheckInOwnerHandler, CheckInSummaryHandler],
})
export class CheckInModule implements OnModuleInit {
    constructor(
        private readonly registry: JobHandlerRegistry,
        private readonly owner: CheckInOwnerHandler,
        private readonly summary: CheckInSummaryHandler,
    ) {}

    onModuleInit(): void {
        this.registry.register(CHECK_IN_OWNER_TYPE, this.owner.handle);
        this.registry.register(CHECK_IN_SUMMARY_TYPE, this.summary.handle);
    }
}
