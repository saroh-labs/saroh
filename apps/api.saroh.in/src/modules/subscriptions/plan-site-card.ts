import { NotFoundException } from "@nestjs/common";
import { prisma } from "@saroh/database";

/**
 * What a plan's card says on the business's site (DEC-318): up to eight
 * short lines ("Everything in Open gym") and "Most members pick this" on
 * one plan of the business. Saved straight onto the plan, not through its
 * draft, as "Classes it includes" is: it changes no price and no terms.
 */

export const PLAN_FEATURES_MAX = 8;
export const PLAN_FEATURE_LENGTH = 80;

export interface PlanSiteCard {
    features: string[];
    highlighted: boolean;
}

/** The lines as kept: trimmed, blanks and repeats dropped, in order. */
export function cleanFeatures(lines: readonly string[]): string[] {
    return [...new Set(lines.map((l) => l.trim()).filter(Boolean))];
}

/**
 * Save the card. Highlighting a plan takes the mark off the business's
 * others in the same transaction, so at most one has it: the business's
 * plans are locked first, so two saves at once go one after the other.
 */
export async function setPlanSiteCard(
    organizationId: string,
    planId: string,
    input: { features?: string[]; highlighted?: boolean },
): Promise<PlanSiteCard> {
    return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "SubscriptionPlan"
            WHERE "organizationId" = ${organizationId}
            ORDER BY id
            FOR UPDATE`;
        const plan = await tx.subscriptionPlan.findFirst({
            where: { id: planId, organizationId },
            select: { id: true },
        });
        if (!plan) throw new NotFoundException("Plan not found");
        if (input.highlighted === true) {
            await tx.subscriptionPlan.updateMany({
                where: {
                    organizationId,
                    highlighted: true,
                    id: { not: planId },
                },
                data: { highlighted: false },
            });
        }
        return tx.subscriptionPlan.update({
            where: { id: planId },
            data: {
                ...(input.features !== undefined
                    ? { features: cleanFeatures(input.features) }
                    : {}),
                ...(input.highlighted !== undefined
                    ? { highlighted: input.highlighted }
                    : {}),
            },
            select: { features: true, highlighted: true },
        });
    });
}
