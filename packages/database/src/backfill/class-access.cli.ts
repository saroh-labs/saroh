/**
 * NOT RUN. Waits for the owner's go (DEC-315: "Plans are not backfilled
 * without the owner's go").
 *
 * Says once, for each business that runs classes, which classes its
 * existing membership plans include, so the unlimited fix reaches plans
 * made before the setting: a plan with classes a month, or with no limit,
 * of a business with an active class (a service with more than one place),
 * becomes "Every class". Plans that already say (classAccess set) are left
 * alone. Gym-floor-only plans with no limit then need switching to "No
 * classes" by hand in the plan editor, or their members get free classes:
 * the dry run lists them for that reason.
 *
 *   DATABASE_URL=... DATABASE_TARGET_CONFIRM=<database> \
 *     pnpm --filter @saroh/database exec tsx src/backfill/class-access.cli.ts [--dry-run]
 *
 * `--dry-run` lists and writes nothing. Safe to run more than once.
 */
import { assertDatabaseTarget } from "../database-target";
import { loadEnvFallback } from "../load-env";

loadEnvFallback();

async function main() {
    const target = assertDatabaseTarget(process.env.DATABASE_URL);
    const dryRun = process.argv.includes("--dry-run");
    const { prisma, disconnectDatabase } = await import("../client");
    try {
        const plans = await prisma.subscriptionPlan.findMany({
            where: {
                classAccess: null,
                status: { not: "ARCHIVED" },
                organization: {
                    services: {
                        some: {
                            capacity: { gt: 1 },
                            status: "ACTIVE",
                            deletedAt: null,
                        },
                    },
                },
            },
            select: { id: true, classesPerMonth: true, organizationId: true },
        });
        const open = plans.filter((p) => p.classesPerMonth === null);
        console.log(
            `[class-access] ${target.database}: ${plans.length} plan(s) to say "Every class"; ${open.length} of them have no limit and become unlimited. Check those for gym-floor-only plans.`,
        );
        for (const p of open) {
            console.log(
                `[class-access]   no limit: plan ${p.id} (business ${p.organizationId})`,
            );
        }
        if (dryRun) return;
        const done = await prisma.subscriptionPlan.updateMany({
            where: { id: { in: plans.map((p) => p.id) }, classAccess: null },
            data: { classAccess: "ALL" },
        });
        console.log(`[class-access] wrote ${done.count} plan(s)`);
    } finally {
        await disconnectDatabase();
    }
}

main().catch((e: unknown) => {
    console.error("[class-access] failed:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
});
