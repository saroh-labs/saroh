/**
 * Reading a database error's kind, whichever layer raised it (#106).
 *
 * A serializable transaction that loses a race fails with Postgres 40001.
 * Prisma reports that as `P2034`, but not always: through the pg driver
 * adapter, a conflict raised inside an interactive transaction can surface as
 * a bare `DriverAdapterError` whose `cause.kind` is `TransactionWriteConflict`,
 * with no `code` at all. Every `code === "P2034"` check missed it, so a
 * booking that lost the race for the last seat answered 500 instead of "fully
 * booked". The load smoke found 56 of those in 8,165 concurrent bookings.
 *
 * A raw query (`$queryRaw`) that loses the race inside one is a third
 * shape: `P2010`, "Raw query failed. Code: `40001`", with the Postgres
 * code in `meta` or only in the message. Read as anything else, a booking
 * made by hand beside another answered 500 (gate, 20 Oct 2026).
 */

interface MaybeDbError {
    code?: unknown;
    name?: unknown;
    cause?: unknown;
    meta?: unknown;
    message?: unknown;
}

/** A raw query's failure (P2010) that was Postgres's 40001. */
function rawSerializationFailure(e: MaybeDbError): boolean {
    if (e.code !== "P2010") return false;
    if (typeof e.meta === "object" && e.meta !== null) {
        const meta = e.meta as {
            code?: unknown;
            driverAdapterError?: { cause?: { originalCode?: unknown } };
        };
        if (meta.code === "40001") return true;
        if (meta.driverAdapterError?.cause?.originalCode === "40001")
            return true;
    }
    return typeof e.message === "string" && e.message.includes("`40001`");
}

/** True when Postgres aborted the transaction as a serialization failure. */
export function isSerializationFailure(err: unknown): boolean {
    if (typeof err !== "object" || err === null) return false;
    const e = err as MaybeDbError;
    if (e.code === "P2034") return true;
    if (rawSerializationFailure(e)) return true;
    if (typeof e.cause === "object" && e.cause !== null) {
        const cause = e.cause as { kind?: unknown; originalCode?: unknown };
        if (cause.kind === "TransactionWriteConflict") return true;
        if (cause.originalCode === "40001") return true;
    }
    return false;
}

/**
 * True when Postgres killed the transaction as a deadlock's victim (40P01).
 * Prisma gives it no code of its own: it is read from the error's words.
 */
export function isDeadlock(err: unknown): boolean {
    if (typeof err !== "object" || err === null) return false;
    const { meta, message } = err as MaybeDbError;
    const text = `${JSON.stringify(meta ?? null)} ${typeof message === "string" ? message : ""}`;
    return text.includes("40P01") || text.includes("deadlock detected");
}

/**
 * The Prisma error code, with a driver-adapter serialization failure read as
 * the `P2034` it means. `undefined` for anything that isn't a database error.
 */
export function prismaErrorCode(err: unknown): string | undefined {
    if (isSerializationFailure(err)) return "P2034";
    if (typeof err !== "object" || err === null) return undefined;
    const code = (err as MaybeDbError).code;
    return typeof code === "string" ? code : undefined;
}
