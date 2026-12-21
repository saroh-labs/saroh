import { forwardRef, Module } from "@nestjs/common";

import { BookingsModule } from "../bookings/bookings.module";
import { CapabilitiesModule } from "../capabilities/capabilities.module";
import { OrganizationsModule } from "../organizations/organizations.module";
import { SiteAccountsModule } from "../site-accounts/site-accounts.module";
import { CheckInController } from "./check-in.controller";
import { CheckInService } from "./check-in.service";
import { PublicCheckInController } from "./public-check-in.controller";

/** QR check-in and visits (DEC-313). */
@Module({
    imports: [
        BookingsModule,
        SiteAccountsModule,
        CapabilitiesModule,
        forwardRef(() => OrganizationsModule),
    ],
    controllers: [CheckInController, PublicCheckInController],
    providers: [CheckInService],
})
export class CheckInModule {}
