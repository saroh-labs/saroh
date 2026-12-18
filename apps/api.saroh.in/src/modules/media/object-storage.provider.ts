import type { Provider } from "@nestjs/common";
import { Logger } from "@nestjs/common";
import type { MediaBucket } from "@saroh/database";
import type { Edition } from "@saroh/edition";
import { editionProfile } from "@saroh/edition";
import type { ObjectStorage } from "@saroh/object-storage";
import { createMemoryStorage, createR2Storage } from "@saroh/object-storage";

import { editionOf } from "../../common/app-url";
import { env } from "../../env";

/**
 * DI token for {@link MediaStorages}: every media bucket, chosen by the
 * business's edition for a new file and by the bucket a stored file was
 * written to for everything after. Handlers depend on the port only, never
 * on a concrete adapter (S2-008a design goal).
 */
export const OBJECT_STORAGE = Symbol("OBJECT_STORAGE");

/** A bucket and the storage that reaches it. */
export interface BucketStorage {
    bucket: MediaBucket;
    storage: ObjectStorage;
}

/**
 * The media buckets (owner, 22 Nov 2026): India's and development's main
 * bucket, and Global businesses' own once `R2_GLOBAL_BUCKET` is set. A
 * Global business's new files only ever go to the Global bucket; a file
 * already stored is read and deleted where it was written.
 */
export interface MediaStorages {
    /** Where a business with this edition stores a new file. */
    forEdition(edition: Edition): BucketStorage;
    /** The same, by the business's edition read from its row. */
    forOrganization(organizationId: string): Promise<BucketStorage>;
    /**
     * Where a business with this edition stores a private file (a data
     * export, an Ask AI image): its private bucket, served only by signed
     * links. Without one, its public bucket, as before.
     */
    privateFor(edition: Edition): BucketStorage;
    /** The same, by the business's edition read from its row. */
    privateForOrganization(organizationId: string): Promise<BucketStorage>;
    /** Where a stored file is: the bucket it was written to. */
    of(bucket: MediaBucket): ObjectStorage;
    /** The bucket that serves `key` at exactly `url`, or null. */
    servingUrl(key: string, url: string): ObjectStorage | null;
    /** Every configured public bucket, main first. */
    readonly all: readonly BucketStorage[];
}

/** The private twins of the main and Global buckets; null when not set. */
export interface PrivateStorages {
    main: ObjectStorage | null;
    global: ObjectStorage | null;
}

/** Is this a private bucket: no public address, signed links only? */
export function isPrivateBucket(bucket: MediaBucket): boolean {
    return bucket === "PRIVATE" || bucket === "GLOBAL_PRIVATE";
}

/** The variable naming each bucket, for an error. */
const BUCKET_ENV: Record<MediaBucket, string> = {
    MAIN: "R2_BUCKET",
    GLOBAL: "R2_GLOBAL_BUCKET",
    PRIVATE: "R2_PRIVATE_BUCKET",
    GLOBAL_PRIVATE: "R2_GLOBAL_PRIVATE_BUCKET",
};

/** Each public bucket's private twin. */
const PRIVATE_OF = { MAIN: "PRIVATE", GLOBAL: "GLOBAL_PRIVATE" } as const;

/** The buckets from their storages; `global` null means Global uses main. */
export function mediaStorages(
    main: ObjectStorage,
    global: ObjectStorage | null,
    privates: PrivateStorages = { main: null, global: null },
): MediaStorages {
    const all: BucketStorage[] = [{ bucket: "MAIN", storage: main }];
    if (global) all.push({ bucket: "GLOBAL", storage: global });
    const forEdition = (edition: Edition): BucketStorage =>
        editionProfile(edition).ownMediaBucket && global
            ? { bucket: "GLOBAL", storage: global }
            : { bucket: "MAIN", storage: main };
    const byBucket: Record<MediaBucket, ObjectStorage | null> = {
        MAIN: main,
        GLOBAL: global,
        PRIVATE: privates.main,
        GLOBAL_PRIVATE: privates.global,
    };
    // The private twin of the edition's public bucket; that public bucket
    // itself while the twin isn't set (see `createPrivateStorages`).
    const privateFor = (edition: Edition): BucketStorage => {
        const pub = forEdition(edition);
        const bucket = PRIVATE_OF[pub.bucket as keyof typeof PRIVATE_OF];
        const storage = byBucket[bucket];
        return storage ? { bucket, storage } : pub;
    };
    return {
        all,
        forEdition,
        // One bucket: nothing to choose, so no read.
        forOrganization: async (organizationId) =>
            global
                ? forEdition(await editionOf(organizationId))
                : forEdition("INDIA"),
        privateFor,
        privateForOrganization: async (organizationId) =>
            global
                ? privateFor(await editionOf(organizationId))
                : privateFor("INDIA"),
        of(bucket) {
            // A row always names one; main for anything else.
            const storage = bucket in byBucket ? byBucket[bucket] : main;
            // Never main in its place: that is another bucket's key space.
            if (!storage) {
                throw new Error(
                    `A file is in the ${bucket} media bucket, but ${BUCKET_ENV[bucket]} is not set`,
                );
            }
            return storage;
        },
        servingUrl(key, url) {
            for (const { storage } of all) {
                try {
                    if (storage.getPublicUrl(key) === url) return storage;
                } catch {
                    // No public base: it serves nothing.
                }
            }
            return null;
        },
    };
}

/**
 * Build the main bucket's {@link ObjectStorage} from the app's typed env at
 * the composition root (the object-storage package never reads
 * `process.env`).
 *
 * When the full R2 credential set is present we construct the Cloudflare R2
 * adapter. Otherwise — local/dev/offline or CI without secrets — we fall back to
 * the network-free in-memory adapter and log a loud warning so nobody mistakes
 * memory storage (bytes are NOT persisted) for the real thing.
 */
export function createObjectStorage(logger: Logger): ObjectStorage {
    if (
        env.R2_ENDPOINT &&
        env.R2_BUCKET &&
        env.R2_ACCESS_KEY_ID &&
        env.R2_SECRET_ACCESS_KEY
    ) {
        logger.log(`Object storage: Cloudflare R2 (bucket "${env.R2_BUCKET}")`);
        return createR2Storage({
            endpoint: env.R2_ENDPOINT,
            bucket: env.R2_BUCKET,
            accessKeyId: env.R2_ACCESS_KEY_ID,
            secretAccessKey: env.R2_SECRET_ACCESS_KEY,
            publicBaseUrl: env.R2_PUBLIC_BASE_URL,
        });
    }

    logger.warn(
        "Object storage: using the IN-MEMORY adapter (no R2 credentials). " +
            "Uploads are trusted and bytes are NOT persisted — dev/test only. " +
            "Set R2_ENDPOINT/R2_BUCKET/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY for real storage.",
    );
    return createMemoryStorage({ publicBaseUrl: env.R2_PUBLIC_BASE_URL });
}

/**
 * Global businesses' bucket, or null when `R2_GLOBAL_BUCKET` is unset (then
 * Global uses the main bucket, as before). `env.ts` refuses a partial set;
 * this checks again for a run under `SKIP_ENV_VALIDATION`.
 */
export function createGlobalObjectStorage(
    logger: Logger,
): ObjectStorage | null {
    if (!env.R2_GLOBAL_BUCKET) return null;
    if (
        !env.R2_ENDPOINT ||
        !env.R2_GLOBAL_ACCESS_KEY_ID ||
        !env.R2_GLOBAL_SECRET_ACCESS_KEY ||
        !env.R2_GLOBAL_PUBLIC_BASE_URL
    ) {
        throw new Error(
            "R2_GLOBAL_BUCKET is set without R2_GLOBAL_PUBLIC_BASE_URL, R2_GLOBAL_ACCESS_KEY_ID, R2_GLOBAL_SECRET_ACCESS_KEY and R2_ENDPOINT: set all or none",
        );
    }
    logger.log(
        `Object storage: Global businesses' R2 bucket "${env.R2_GLOBAL_BUCKET}"`,
    );
    return createR2Storage({
        endpoint: env.R2_ENDPOINT,
        bucket: env.R2_GLOBAL_BUCKET,
        accessKeyId: env.R2_GLOBAL_ACCESS_KEY_ID,
        secretAccessKey: env.R2_GLOBAL_SECRET_ACCESS_KEY,
        publicBaseUrl: env.R2_GLOBAL_PUBLIC_BASE_URL,
    });
}

/**
 * The private buckets, from env: no public base URL, so `getPublicUrl`
 * throws and a file there is only ever read through a signed link.
 *
 * Until their variables are set (local, CI, and a deploy before the keys
 * exist), private files keep going to the public media bucket as they
 * always have, and this warns once at boot, so nothing breaks before then.
 */
export function createPrivateStorages(
    logger: Logger,
    hasGlobal: boolean,
): PrivateStorages {
    const make = (
        bucket: string | undefined,
        accessKeyId: string | undefined,
        secretAccessKey: string | undefined,
    ): ObjectStorage | null => {
        if (!bucket) return null;
        // `env.ts` refuses a partial set; checked again for SKIP_ENV_VALIDATION.
        if (!env.R2_ENDPOINT || !accessKeyId || !secretAccessKey) {
            throw new Error(
                `${bucket}: a private bucket needs its key pair and R2_ENDPOINT: set all or none`,
            );
        }
        logger.log(`Object storage: private R2 bucket "${bucket}"`);
        return createR2Storage({
            endpoint: env.R2_ENDPOINT,
            bucket,
            accessKeyId,
            secretAccessKey,
        });
    };
    const privates = {
        main: make(
            env.R2_PRIVATE_BUCKET,
            env.R2_PRIVATE_ACCESS_KEY_ID,
            env.R2_PRIVATE_SECRET_ACCESS_KEY,
        ),
        global: make(
            env.R2_GLOBAL_PRIVATE_BUCKET,
            env.R2_GLOBAL_PRIVATE_ACCESS_KEY_ID,
            env.R2_GLOBAL_PRIVATE_SECRET_ACCESS_KEY,
        ),
    };
    const missing = [
        ...(privates.main ? [] : ["R2_PRIVATE_BUCKET"]),
        ...(hasGlobal && !privates.global ? ["R2_GLOBAL_PRIVATE_BUCKET"] : []),
    ];
    if (missing.length) {
        logger.warn(
            `Object storage: ${missing.join(" and ")} not set, so data exports and Ask AI images go to the PUBLIC media bucket, ` +
                "readable by anyone with the address. Set R2_PRIVATE_BUCKET, R2_PRIVATE_ACCESS_KEY_ID, R2_PRIVATE_SECRET_ACCESS_KEY " +
                "(and R2_GLOBAL_PRIVATE_* when R2_GLOBAL_BUCKET is set).",
        );
    }
    return privates;
}

/** Every media bucket, from env. */
export function createMediaStorages(logger: Logger): MediaStorages {
    const global = createGlobalObjectStorage(logger);
    return mediaStorages(
        createObjectStorage(logger),
        global,
        createPrivateStorages(logger, global !== null),
    );
}

/**
 * Nest provider exposing {@link MediaStorages} under {@link OBJECT_STORAGE}.
 * Constructed once (singleton) from env.
 */
export const objectStorageProvider: Provider = {
    provide: OBJECT_STORAGE,
    useFactory: (): MediaStorages =>
        createMediaStorages(new Logger("ObjectStorage")),
};
