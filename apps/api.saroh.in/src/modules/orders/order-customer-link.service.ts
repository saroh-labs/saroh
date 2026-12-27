import {
    ConflictException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { prisma } from "@saroh/database";
import { IsString, MaxLength, MinLength } from "class-validator";

import type { OrganizationContext } from "../../common/types/organization-context";
import { resolveContact } from "../customer-workspace/resolve-contact";
import { authorize } from "../organizations/organization-policy";
import { storeCustomerForContact } from "./new-order";
import { assertOrdersAtOwnLocation } from "./order-location";

export class LinkOrderCustomerDto {
    @IsString()
    @MinLength(1)
    @MaxLength(64)
    contactId!: string;
}

/** The order already stands for someone: a link is never moved here. */
export const ORDER_ALREADY_LINKED =
    "This order is already linked to a customer.";

/**
 * "Link to a customer" on an unlinked order (DEC-316): a walk-in, or an
 * order whose store customer no contact stands for (a phone several
 * contacts share, an email a site account guards). Staff pick the person
 * with the name-or-phone search; the link is MANUAL with who made it, and
 * an audit row says so. `order:edit`, as any change to an order (B16).
 *
 * A walk-in gets the storefront customer New order would give that person
 * (`storeCustomerForContact`): theirs at this storefront, else one found or
 * made by their phone or email. An order whose customer is already linked
 * is a 409: moving a link is a merge's job, a person's choice.
 */
@Injectable()
export class OrderCustomerLinkService {
    async link(
        ctx: OrganizationContext,
        orderId: string,
        contactId: string,
    ): Promise<{ contactId: string }> {
        authorize(ctx, "order:edit");
        await assertOrdersAtOwnLocation(ctx, [orderId]);
        const organizationId = ctx.organizationId;
        return prisma.$transaction(async (tx) => {
            // The order's row lock: a payment linking its customer, and two
            // people linking it at once, take turns.
            await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} AND "organizationId" = ${organizationId} FOR UPDATE`;
            const order = await tx.order.findFirst({
                where: { id: orderId, organizationId },
                select: {
                    storeId: true,
                    customerId: true,
                    customer: {
                        select: { identityLinks: { select: { id: true } } },
                    },
                },
            });
            if (!order) throw new NotFoundException("Order not found");
            if (order.customer && order.customer.identityLinks.length > 0) {
                throw new ConflictException(ORDER_ALREADY_LINKED);
            }
            const who = await resolveContact(tx, contactId, organizationId);
            if (!who) throw new NotFoundException("Customer not found");
            if (who.removed) {
                throw new ConflictException(
                    "That customer's details were removed.",
                );
            }
            if (order.customerId) {
                await tx.customerIdentityLink.create({
                    data: {
                        organizationId,
                        contactId: who.id,
                        customerId: order.customerId,
                        reason: "MANUAL",
                        linkedByUserId: ctx.userId,
                    },
                    select: { id: true },
                });
            } else {
                const customerId = await storeCustomerForContact(tx, {
                    storeId: order.storeId,
                    organizationId,
                    userId: ctx.userId,
                    contactId: who.id,
                });
                await tx.order.update({
                    where: { id: orderId },
                    data: { customerId },
                });
            }
            await tx.auditEvent.create({
                data: {
                    action: "order.customer.linked",
                    actorUserId: ctx.userId,
                    organizationId,
                    targetType: "order",
                    targetId: orderId,
                    outcome: "SUCCESS",
                    metadata: {
                        contactId: who.id,
                        walkIn: order.customerId === null,
                    },
                },
            });
            return { contactId: who.id };
        });
    }
}
