import { Injectable } from "@nestjs/common";
import { prisma } from "@saroh/database";

import type { OrganizationContext } from "../../common/types/organization-context";
import { allows, authorize } from "../organizations/organization-policy";
import type { MemberAccountShows } from "../site-accounts/member-account-settings";
import {
    MEMBER_SHOWS_FIELDS,
    MEMBER_SHOWS_RECOMMENDED,
    readShows,
} from "../site-accounts/member-account-settings";
import { takesPaymentOnline } from "../subscriptions/member-invoices";
import type { UpdateMemberAccountDto } from "./member-account.dto";

export interface MemberAccountView {
    settings: MemberAccountShows;
    recommended: MemberAccountShows;
    /** Owner and Admin (`site:update`); anyone else reads. */
    canChange: boolean;
    /** Pay needs a connected provider; the row says so when there is none. */
    paymentsConnected: boolean;
    /** The business's name, for the preview's header. */
    business: string;
}

/**
 * Website › Member account (DEC-312, DEC-316): what members see in their
 * account on the business's site. Reads need `site:read`; changes
 * `site:update`, checked on every write.
 */
@Injectable()
export class MemberAccountService {
    async read(ctx: OrganizationContext): Promise<MemberAccountView> {
        authorize(ctx, "site:read");
        const org = ctx.organizationId;
        const [settings, paymentsConnected, business] = await Promise.all([
            readShows(prisma, org),
            takesPaymentOnline(prisma, org),
            prisma.organization.findUnique({
                where: { id: org },
                select: { name: true },
            }),
        ]);
        return {
            settings,
            recommended: { ...MEMBER_SHOWS_RECOMMENDED },
            canChange: allows(ctx, "site:update"),
            paymentsConnected,
            business: business?.name ?? "",
        };
    }

    async update(
        ctx: OrganizationContext,
        dto: UpdateMemberAccountDto,
    ): Promise<MemberAccountView> {
        authorize(ctx, "site:update");
        const data: Partial<MemberAccountShows> = {};
        for (const k of MEMBER_SHOWS_FIELDS) {
            if (typeof dto[k] === "boolean") data[k] = dto[k];
        }
        const org = ctx.organizationId;
        await prisma.memberAccountSettings.upsert({
            where: { organizationId: org },
            create: {
                organizationId: org,
                ...data,
                updatedByUserId: ctx.userId,
            },
            update: { ...data, updatedByUserId: ctx.userId },
        });
        return this.read(ctx);
    }
}
