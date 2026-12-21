import { forwardRef, Module } from "@nestjs/common";

import { CapabilitiesModule } from "../capabilities/capabilities.module";
import { OrganizationsModule } from "../organizations/organizations.module";
import { MemberAccountController } from "./member-account.controller";
import { MemberAccountService } from "./member-account.service";

/** Website › Member account (DEC-316). */
@Module({
    imports: [CapabilitiesModule, forwardRef(() => OrganizationsModule)],
    controllers: [MemberAccountController],
    providers: [MemberAccountService],
})
export class MemberAccountModule {}
