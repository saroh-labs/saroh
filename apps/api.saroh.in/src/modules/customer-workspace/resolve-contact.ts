import { Prisma } from "@saroh/database";

/**
 * Turn a contact id that came from outside the request's own reads into the
 * contact to write against (DEC-042, C9).
 *
 * A merge keeps the merged-away contact as a tombstone pointing at the
 * survivor (`Contact.mergedIntoId`), so work that captured its id before the
 * merge — a payment webhook, a queued job, a signed-in session, a pay link,
 * a first sign-in's `linkOrCreate` — still finds a row, and lands on the
 * survivor instead of on a record nobody can see.
 *
 * THE RULE FOR WRITERS: any write that takes a contact id from a webhook, a
 * job payload, a session's account, a token or a page loaded earlier calls
 * this in its transaction and writes against the returned `id`.
 *
 * It takes `FOR SHARE` on the contact row (and on the survivor's, after one
 * hop). That conflicts with the merge's `FOR UPDATE`, so the write either
 * commits before the merge — and the merge moves its row — or after it, and
 * lands on the survivor. A merge re-points older tombstones to the new
 * survivor, so the chain is one hop; a few more are followed defensively.
 *
 * A WRITER OF THE CONTACT ROW ITSELF (a name or a phone filled in) calls
 * `resolveContactForWrite` instead: it takes `FOR NO KEY UPDATE`, the lock
 * that UPDATE needs. Resolved for share, two such writers both hold the
 * share lock, each waits for the other's to upgrade, and Postgres kills one
 * (40P01: two checkouts at once by one customer, Dec 2026). A write that
 * sets a key column (`email`) would need `FOR UPDATE`; none does.
 *
 * Outside a transaction the lock ends with the statement: the answer is
 * still the right contact, it just isn't held.
 *
 * A contact removed for privacy (C11) resolves to itself with `removed`
 * set, and the writer refuses as it would for a missing contact.
 *
 * Returns null when there is no such contact (in `organizationId`, when
 * given).
 */

export interface ResolvedContact {
    /** The contact to write against: the survivor, for a tombstone. */
    id: string;
    organizationId: string;
    /** The tombstone the id named, when it was one; otherwise null. */
    mergedFrom: string | null;
    /** Removed for privacy (C11): refuse the write. */
    removed: boolean;
}

type Db = Pick<Prisma.TransactionClient, "$queryRaw">;

interface Row {
    id: string;
    organizationId: string;
    mergedIntoId: string | null;
    email: string;
    removedAt: Date | null;
}

/** A merge keeps the chain at one hop; this is only a backstop. */
const MAX_HOPS = 3;

/**
 * Removed for privacy (C11): `Contact.removedAt` is set, and the email is
 * the `removed+<id>@removed.invalid` placeholder (`contacts/contact-email.ts`).
 * Either says so; a caller that didn't select `removedAt` still knows from
 * the email.
 */
export function isRemovedContact(row: {
    email: string;
    removedAt?: Date | null;
}): boolean {
    if (row.removedAt) return true;
    const email = row.email.trim().toLowerCase();
    return email.startsWith("removed+") && email.endsWith("@removed.invalid");
}

async function lockRow(
    db: Db,
    contactId: string,
    organizationId: string | undefined,
    forWrite: boolean,
): Promise<Row | null> {
    const lock = forWrite
        ? Prisma.sql`FOR NO KEY UPDATE`
        : Prisma.sql`FOR SHARE`;
    const rows = organizationId
        ? await db.$queryRaw<Row[]>`
            SELECT id, "organizationId", "mergedIntoId", email, "removedAt" FROM "Contact"
            WHERE id = ${contactId} AND "organizationId" = ${organizationId}
            ${lock}`
        : await db.$queryRaw<Row[]>`
            SELECT id, "organizationId", "mergedIntoId", email, "removedAt" FROM "Contact"
            WHERE id = ${contactId}
            ${lock}`;
    return rows[0] ?? null;
}

/** The contact to write against for `contactId`; see the note at the top. */
export function resolveContact(
    db: Db,
    contactId: string,
    organizationId?: string,
): Promise<ResolvedContact | null> {
    return resolve(db, contactId, organizationId, false);
}

/**
 * {@link resolveContact} for a transaction that goes on to update the
 * contact row: locked at the strength of that write, so two of them queue.
 */
export function resolveContactForWrite(
    db: Db,
    contactId: string,
    organizationId?: string,
): Promise<ResolvedContact | null> {
    return resolve(db, contactId, organizationId, true);
}

async function resolve(
    db: Db,
    contactId: string,
    organizationId: string | undefined,
    forWrite: boolean,
): Promise<ResolvedContact | null> {
    let row = await lockRow(db, contactId, organizationId, forWrite);
    if (!row) return null;
    let mergedFrom: string | null = null;
    for (let hop = 0; hop < MAX_HOPS && row.mergedIntoId; hop += 1) {
        mergedFrom ??= row.id;
        const next = await lockRow(
            db,
            row.mergedIntoId,
            row.organizationId,
            forWrite,
        );
        if (!next) break;
        row = next;
    }
    return {
        id: row.id,
        organizationId: row.organizationId,
        mergedFrom,
        removed: isRemovedContact(row),
    };
}
