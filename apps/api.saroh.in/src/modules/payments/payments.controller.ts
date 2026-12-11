import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpException,
    HttpStatus,
    Param,
    Patch,
    Post,
    UseGuards,
} from "@nestjs/common";

import { LifecycleWrite } from "../../common/decorators/lifecycle-write.decorator";
import { OrgContext } from "../../common/decorators/org-context.decorator";
import { BetterAuthGuard } from "../../common/guards/better-auth.guard";
import { OrganizationGuard } from "../../common/guards/organization.guard";
import type { OrganizationContext } from "../../common/types/organization-context";
import { ModuleEnforcementGuard } from "../capabilities/module-enforcement.guard";
import { RequireModule } from "../capabilities/require-module.decorator";
import { toCents } from "../invoices/totals";
import { SharedRateLimiter } from "../rate-limits/shared-window";
import {
    CheckKeysDto,
    CheckoutStyleDto,
    ConnectProviderDto,
    CreateIntentDto,
    RefundOrderDto,
    WebhookSecretDto,
} from "./dto";
import { PaymentsService } from "./payments.service";

/**
 * Org merchant-payments endpoints (S5-002), scoped to
 * `/organizations/:organizationId`.
 *
 * Double-guarded: `BetterAuthGuard` authenticates the session user and
 * `OrganizationGuard` resolves an authorized {@link OrganizationContext} from
 * the `:organizationId` param. Handlers receive only that proven context via
 * `@OrgContext()`; the service enforces `payment:manage` / `payment:read`
 * (an order's refunds: `order:refund`, B16) on top. Provider secrets are inbound-only and never echoed back.
 */
@Controller("organizations/:organizationId")
@UseGuards(BetterAuthGuard, OrganizationGuard, ModuleEnforcementGuard)
export class PaymentsController {
    constructor(private readonly payments: PaymentsService) {}

    /**
     * Each key check is a call out to the provider and says whether a pair
     * of keys works, so it is braked per person in a business: plenty for
     * typos, too few to try keys in bulk.
     */
    private readonly keyChecks = new SharedRateLimiter(
        "payment-key-checks",
        20,
        10 * 60_000,
    );

    /*
     * Annotated per METHOD, not on the controller. The runbook forbids gating
     * refunds and payment status on a module: money already taken must stay
     * refundable and reconcilable after Payments is switched off. Connecting
     * and disconnecting a provider are new commands, which is exactly what the
     * rollout says to annotate first.
     */
    @Post("payment-providers")
    @RequireModule("PAYMENTS")
    @HttpCode(201)
    connect(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: ConnectProviderDto,
    ) {
        return this.payments.connectProvider(ctx, dto);
    }

    /**
     * Asks the provider whether a pair of keys works, before the rest of
     * the connect sheet. Stores nothing. A literal path under the POST.
     */
    @Post("payment-providers/check")
    @RequireModule("PAYMENTS")
    @HttpCode(200)
    async checkKeys(
        @OrgContext() ctx: OrganizationContext,
        @Body() dto: CheckKeysDto,
    ) {
        const who = `${ctx.organizationId}:${ctx.userId}`;
        if (!(await this.keyChecks.take(who))) {
            throw new HttpException(
                "You've checked keys many times in a few minutes. Wait ten minutes, then try again.",
                HttpStatus.TOO_MANY_REQUESTS,
            );
        }
        return this.payments.checkProviderKeys(ctx, dto);
    }

    @Get("payment-providers")
    list(@OrgContext() ctx: OrganizationContext) {
        return this.payments.listProviders(ctx);
    }

    /**
     * Each provider's webhook for setup (DEC-063): the address to register,
     * the events to tick, and when a payment update last arrived. A literal
     * path, declared before any `payment-providers/:provider` read.
     */
    @Get("payment-providers/webhooks")
    webhooks(@OrgContext() ctx: OrganizationContext) {
        return this.payments.webhookSetup(ctx);
    }

    /** Where a Stripe connection's customers pay (DEC-208, 8 Nov). */
    @Patch("payment-providers/:provider/checkout-style")
    @RequireModule("PAYMENTS")
    setCheckoutStyle(
        @OrgContext() ctx: OrganizationContext,
        @Param("provider") provider: string,
        @Body() dto: CheckoutStyleDto,
    ) {
        return this.payments.setCheckoutStyle(ctx, provider, dto.checkoutStyle);
    }

    /** A connection's webhook signing secret, changed on its own. */
    @Patch("payment-providers/:provider/webhook-secret")
    @RequireModule("PAYMENTS")
    setWebhookSecret(
        @OrgContext() ctx: OrganizationContext,
        @Param("provider") provider: string,
        @Body() dto: WebhookSecretDto,
    ) {
        return this.payments.setWebhookSecret(ctx, provider, dto.webhookSecret);
    }

    @Delete("payment-providers/:provider")
    @RequireModule("PAYMENTS")
    disconnect(
        @OrgContext() ctx: OrganizationContext,
        @Param("provider") provider: string,
    ) {
        return this.payments.disconnectProvider(ctx, provider);
    }

    @Post("orders/:orderId/payment-intent")
    @LifecycleWrite("wind-down")
    @HttpCode(201)
    createIntent(
        @OrgContext() ctx: OrganizationContext,
        @Param("orderId") orderId: string,
        @Body() dto: CreateIntentDto,
    ) {
        return this.payments.createIntentForOrder(ctx, orderId, {
            idempotencyKey: dto.idempotencyKey,
            provider: dto.provider,
        });
    }

    @Get("orders/:orderId/payments")
    listOrderPayments(
        @OrgContext() ctx: OrganizationContext,
        @Param("orderId") orderId: string,
    ) {
        return this.payments.listOrderPayments(ctx, orderId);
    }

    @Post("orders/:orderId/refund")
    @LifecycleWrite("wind-down")
    @HttpCode(201)
    refund(
        @OrgContext() ctx: OrganizationContext,
        @Param("orderId") orderId: string,
        @Body() dto: RefundOrderDto,
    ) {
        return this.payments.initiateRefund(ctx, orderId, {
            kind: dto.kind,
            reason: dto.reason,
            amountCents:
                dto.amount !== undefined ? toCents(dto.amount) : undefined,
            lines: dto.lines,
            putBack: dto.putBack,
            idempotencyKey: dto.idempotencyKey,
        });
    }

    /**
     * Refund a payment taken at a different amount than asked (PAY-06):
     * exactly what was captured, against that payment. The order or
     * invoice is left as it is. No module gate: money already taken stays
     * refundable.
     */
    @Post("payment-attempts/:attemptId/refund")
    @LifecycleWrite("wind-down")
    @HttpCode(201)
    refundMismatch(
        @OrgContext() ctx: OrganizationContext,
        @Param("attemptId") attemptId: string,
    ) {
        return this.payments.refundAmountMismatch(ctx, attemptId);
    }

    /** Try again a refund whose provider answer was lost — it looks first (#508). */
    @Post("orders/:orderId/refunds/:refundId/retry")
    @LifecycleWrite("wind-down")
    @HttpCode(200)
    retryRefund(
        @OrgContext() ctx: OrganizationContext,
        @Param("orderId") orderId: string,
        @Param("refundId") refundId: string,
    ) {
        return this.payments.retryRefund(ctx, orderId, refundId);
    }
}
