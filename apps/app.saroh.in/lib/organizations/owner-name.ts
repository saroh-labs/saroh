/**
 * Who a read-only screen tells Staff to ask (the gyms boards: "Ask Vikram
 * if something should change"): the owner's first name. Client-safe; the read is
 * in `queries.ts`, its service in `owner-name-access.ts`.
 */
export interface OwnerName {
    /** The owner's first name; null when there is none to say. */
    firstName: string | null;
}

/** The first owner with a name, by first name. */
export function ownerFirstName(
    members: readonly {
        role: string;
        roleKey?: string | null;
        name?: string | null;
    }[],
): string | null {
    const owner = members.find(
        (m) => (m.roleKey ?? m.role) === "OWNER" && m.name?.trim(),
    );
    return owner?.name?.trim().split(/\s+/)[0] ?? null;
}
