/**
 * Which classes a membership plan includes (DEC-315): NONE, ALL, or CHOSEN
 * (the classes and batches named in `PlanClassAccess`). A plan from before
 * the setting (`classAccess` null) is read as it always was: a plan with
 * classes a month includes every class, one without includes none. So a
 * gym-floor plan never gives free classes until the owner says it should,
 * and no plan is backfilled (see `scripts/backfill-class-access.ts`).
 */

export const CLASS_ACCESS = ["NONE", "ALL", "CHOSEN"] as const;
export type ClassAccess = (typeof CLASS_ACCESS)[number];

/** What the access read selects from a plan. */
export const CLASS_ACCESS_SELECT = {
    classAccess: true,
    classAccessItems: { select: { serviceId: true, batchId: true } },
} as const;

export interface ClassAccessSource {
    classAccess: string | null;
    classesPerMonth: number | null;
    classAccessItems?: { serviceId: string | null; batchId: string | null }[];
}

/**
 * Whether the plan includes this class (and batch, when joining one):
 * true or false once the plan says; null for a plan from before the
 * setting, which the caller reads by its classes a month as before.
 */
export function includesClass(
    plan: ClassAccessSource,
    serviceId: string,
    batchId?: string | null,
): boolean | null {
    switch (plan.classAccess) {
        case "ALL":
            return true;
        case "NONE":
            return false;
        case "CHOSEN":
            return (plan.classAccessItems ?? []).some(
                (i) =>
                    i.serviceId === serviceId ||
                    (batchId != null && i.batchId === batchId),
            );
        default:
            return null;
    }
}

/**
 * Whether a membership pays for this class, given its period's allowance:
 * a plan that says it includes the class pays (no limit: unlimited); one
 * from before the setting pays only with classes a month, as before.
 */
export function membershipPays(
    plan: ClassAccessSource,
    allowance: number | null,
    serviceId: string,
    batchId?: string | null,
): boolean {
    const access = includesClass(plan, serviceId, batchId);
    if (access === false) return false;
    if (access === true) return allowance === null || allowance > 0;
    return allowance !== null && allowance > 0;
}
