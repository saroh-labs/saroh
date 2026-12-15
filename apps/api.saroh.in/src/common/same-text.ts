/**
 * A Prisma filter for a column equal to `value`, letter case aside.
 * Prisma renders an insensitive `equals` as `ILIKE $1` without escaping, so
 * `%` and `_` in a typed value would be wildcards (`a_ha@x.com` matching
 * `asha@x.com`). They and `\` are escaped here, so only the value itself
 * matches (DEV_LEARNINGS 2026-12-15).
 */
export function sameText(value: string): {
    equals: string;
    mode: "insensitive";
} {
    return {
        equals: value.replace(/[\\%_]/g, (c) => `\\${c}`),
        mode: "insensitive",
    };
}
