import type { OnModuleInit } from "@nestjs/common";
import {
    BadRequestException,
    HttpException,
    HttpStatus,
    Inject,
    Injectable,
    Logger,
} from "@nestjs/common";
import type {
    GoogleFontEntry,
    GoogleFontFace,
    SiteFontFiles,
    TextStyles,
} from "@saroh/block-contract";
import {
    chosenFontFamilies,
    googleFontFaces,
    googleFontObjectKey,
    googleFontPath,
    loadGoogleFonts,
    MIRRORED_SUBSETS,
    registerFontFamilies,
} from "@saroh/block-contract";
import type { Job } from "@saroh/database";
import type { ObjectStorage } from "@saroh/object-storage";

import type { StrictDeps } from "../../../common/net/ssrf";
import { STRICT_DEPS, strictFetch } from "../../../common/net/ssrf";
import type { OrganizationContext } from "../../../common/types/organization-context";
import type { JobQueue } from "../../jobs/job-queue.port";
import { JOB_QUEUE } from "../../jobs/job-queue.port";
import type { MediaStorages } from "../../media/object-storage.provider";
import { OBJECT_STORAGE } from "../../media/object-storage.provider";
import { authorize } from "../../organizations/organization-policy";
import type { WindowLimiter } from "../../rate-limits/shared-window";
import { SharedRateLimiter } from "../../rate-limits/shared-window";
import { assertSiteInOrg } from "../site-access";

/** Mirrors a chosen Google family's files into Saroh's storage (DEC-295). */
export const SITE_FONT_MIRROR_TYPE = "site.font.mirror";

/**
 * The only hosts the mirror fetches from: Google's stylesheet and its font
 * files. Every URL is checked against these before `strictFetch` (https,
 * port 443, public addresses only, no redirects) sees it.
 */
export const FONT_HOSTS = new Set([
    "fonts.googleapis.com",
    "fonts.gstatic.com",
]);
/** One deadline per request: the stylesheet, or one file. */
export const FONT_FETCH_TIMEOUT_MS = 10_000;
/** A stylesheet for a few weights is a few kilobytes. */
const MAX_CSS_BYTES = 256 * 1024;
/** One subset of one weight; the largest Latin cut is well under this. */
export const MAX_FONT_FILE_BYTES = 2 * 1024 * 1024;
/**
 * Google serves woff2 to a browser that can read it and TrueType to anything
 * else, so the stylesheet is asked for as a current browser.
 */
const BROWSER_UA =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

/** A face's block in Google's stylesheet: `/* latin *\/ @font-face { … }`. */
const BLOCK = /\/\*\s*([a-z-]+)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g;

interface CssFace {
    subset: string;
    weight: number;
    style: string;
    url: string;
    unicodeRange: string;
}

/** The faces a Google stylesheet declares. Pure, for the specs. */
export function parseFontCss(css: string): CssFace[] {
    return [...css.matchAll(BLOCK)].flatMap(([, subset, body]) => {
        const weight = /font-weight:\s*(\d{3})/.exec(body)?.[1];
        const style = /font-style:\s*(normal|italic)/.exec(body)?.[1];
        const url =
            /src:\s*url\((https:\/\/[^)\s]+)\)\s*format\('woff2'\)/.exec(
                body,
            )?.[1];
        const range = /unicode-range:\s*([^;]+);/.exec(body)?.[1];
        return weight && style && url
            ? [
                  {
                      subset,
                      weight: Number(weight),
                      style,
                      url,
                      unicodeRange: range?.trim() ?? "",
                  },
              ]
            : [];
    });
}

/**
 * A family's files in Saroh's storage, fetched from Google once and shared by
 * every site that chooses it (DEC-295). A visitor's browser and the site
 * build never call Google: pages load these files from the media bucket.
 *
 * Choosing a family never waits on Google: the style saves, the page sets the
 * family's fallback stack, and a `site.font.mirror` job fetches what is
 * missing, retried by the worker until the files are there. A file already
 * stored is never fetched again.
 */
@Injectable()
export class FontMirrorService implements OnModuleInit {
    private readonly logger = new Logger(FontMirrorService.name);
    private catalogue = new Map<string, GoogleFontEntry>();
    /**
     * The editor's "prepare this font", per business: a picker's worth, in
     * Redis so every replica shares one window. Replaced in the specs.
     */
    limiter: WindowLimiter = new SharedRateLimiter(
        "site-font-prepare",
        60,
        60_000,
    );
    /**
     * One mirror job per family at a time: a picker polling a family that
     * isn't ready yet, or many sites choosing it, queue one job per window.
     * Longer than the job's retries, so a running job isn't joined by more.
     * Replaced in the specs.
     */
    queued: WindowLimiter = new SharedRateLimiter(
        "site-font-mirror-queued",
        1,
        10 * 60_000,
    );
    /** The network, replaced in the specs: they never call Google. */
    deps: StrictDeps = STRICT_DEPS;

    constructor(
        @Inject(OBJECT_STORAGE) private readonly storages: MediaStorages,
        @Inject(JOB_QUEUE) private readonly queue: JobQueue,
    ) {}

    /**
     * Load the catalogue and register it with the text styles' family check
     * (`registerFontFamilies`), so `parseSiteStyle` and a section's styles
     * take any family that can be served, and refuse a weight it lacks.
     */
    async onModuleInit(): Promise<void> {
        await this.loadCatalogue();
    }

    /** Fonts are Saroh's, not a business's: the main bucket holds them. */
    private get storage(): ObjectStorage {
        return this.storages.all[0].storage;
    }

    private async loadCatalogue(): Promise<void> {
        if (this.catalogue.size > 0) return;
        const servable = (await loadGoogleFonts()).filter(
            (e) => googleFontFaces(e).length > 0,
        );
        this.catalogue = new Map(servable.map((e) => [e.family, e]));
        registerFontFamilies(servable);
    }

    /** The catalogue entry for a family that can be served, or undefined. */
    async known(family: unknown): Promise<GoogleFontEntry | undefined> {
        await this.loadCatalogue();
        return typeof family === "string"
            ? this.catalogue.get(family)
            : undefined;
    }

    /** A family's faces: the defaults plus the weights a style sets in it. */
    private facesOf(family: string, weights: readonly number[] = []) {
        const entry = this.catalogue.get(family);
        return entry ? googleFontFaces(entry, weights) : [];
    }

    /**
     * The files a publication carries for the families its text styles set:
     * paths on the site's own address (`googleFontPath`: the merchant-site
     * Worker streams them from the bucket, so no CORS) and Google's ranges,
     * the same whether or not the mirror
     * has finished (a file not there yet fails to load and the fallback
     * stack shows). Synchronous for `buildSnapshot`; the catalogue is loaded
     * at boot.
     */
    filesFor(text: TextStyles | undefined): SiteFontFiles[] {
        return [...chosenFontFamilies(text)].flatMap(([family, weights]) => {
            const entry = this.catalogue.get(family);
            if (!entry) return [];
            return [
                {
                    family,
                    category: entry.category,
                    faces: this.facesOf(family, weights).map((face) => ({
                        weight: face.weight,
                        style: face.style,
                        unicodeRange: MIRRORED_SUBSETS[face.subset],
                        url: googleFontPath(family, face),
                    })),
                },
            ];
        });
    }

    /**
     * Fetch and store whatever of a family's files is missing. True when every
     * file is stored. Never throws for Google's answer: a refused or failed
     * file leaves it missing, for the job to try again.
     */
    async mirror(
        family: string,
        alsoWeights: readonly number[] = [],
    ): Promise<boolean> {
        if (!(await this.known(family))) return false;
        const missing = await this.missingFaces(family, alsoWeights);
        if (missing.length === 0) return true;

        const weights = [...new Set(missing.map((f) => f.weight))].sort(
            (a, b) => a - b,
        );
        const css = await this.fetchText(
            `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weights.join(";")}&display=swap`,
        );
        if (css === null) return false;
        const offered = parseFontCss(css);

        let stored = 0;
        for (const face of missing) {
            const source = offered.find(
                (o) =>
                    o.subset === face.subset &&
                    o.weight === face.weight &&
                    o.style === face.style,
            );
            if (!source) continue;
            if (
                source.unicodeRange &&
                source.unicodeRange !== MIRRORED_SUBSETS[face.subset]
            ) {
                // Pages carry Saroh's copy of the range; Google moved one.
                this.logger.warn(
                    `font_mirror_range_changed family="${family}" subset=${face.subset}`,
                );
            }
            const bytes = await this.fetchFont(source.url);
            if (!bytes) continue;
            await this.storage.putObject(
                googleFontObjectKey(family, face),
                bytes,
                { contentType: "font/woff2", contentLength: bytes.byteLength },
            );
            stored += 1;
        }
        return stored === missing.length;
    }

    /**
     * Queue the mirror for each family a saved style sets whose files aren't
     * all stored yet. Called after a style is saved; never fails the save.
     */
    async prepare(text: TextStyles | undefined): Promise<void> {
        for (const [family, weights] of chosenFontFamilies(text)) {
            try {
                if (!(await this.known(family))) continue;
                if ((await this.missingFaces(family, weights)).length > 0) {
                    await this.queueMirror(family, weights);
                }
            } catch (error) {
                this.logger.warn(
                    `font_mirror_queue_failed family="${family}" error=${error instanceof Error ? error.name : "unknown"}`,
                );
            }
        }
    }

    /**
     * The editor's "use this font" (and its preview). Never fetches inline:
     * `ready` when every file is already stored, else the mirror job is
     * queued and the picker says the font is being prepared.
     */
    async prepareForSite(
        ctx: OrganizationContext,
        siteId: string,
        family: string,
    ): Promise<{
        family: string;
        ready: boolean;
        files: SiteFontFiles | null;
    }> {
        authorize(ctx, "site:update");
        await assertSiteInOrg(ctx, siteId);
        if (!(await this.limiter.take(ctx.organizationId))) {
            throw new HttpException(
                "Too many fonts at once. Try again in a minute.",
                HttpStatus.TOO_MANY_REQUESTS,
            );
        }
        // Only a catalogue family is ever queued: no client string reaches
        // Google or a stylesheet.
        if (!(await this.known(family))) {
            throw new BadRequestException({
                message: "Choose one of the fonts offered",
                details: { field: "family" },
            });
        }
        const ready = (await this.missingFaces(family, [])).length === 0;
        if (!ready) await this.queueMirror(family, []);
        return {
            family,
            ready,
            files: this.filesFor({ heading: { family } })[0] ?? null,
        };
    }

    /** Queue the family's mirror job, unless one was queued this window. */
    private async queueMirror(
        family: string,
        weights: number[],
    ): Promise<void> {
        if (!(await this.queued.take(family))) return;
        await this.queue.enqueue({
            type: SITE_FONT_MIRROR_TYPE,
            payload: { family, weights },
        });
    }

    /** `site.font.mirror`: throws while files are missing, so the worker retries. */
    readonly handle = async (job: Job): Promise<void> => {
        const payload = job.payload as {
            family?: unknown;
            weights?: unknown;
        } | null;
        const family = payload?.family;
        // A family no longer in the catalogue has nothing to fetch.
        if (typeof family !== "string" || !(await this.known(family))) return;
        const weights = Array.isArray(payload?.weights)
            ? payload.weights.filter((w): w is number => Number.isInteger(w))
            : [];
        if (!(await this.mirror(family, weights))) {
            throw new Error(`Font files not all mirrored yet: ${family}`);
        }
    };

    private async missingFaces(
        family: string,
        weights: readonly number[],
    ): Promise<GoogleFontFace[]> {
        const missing: GoogleFontFace[] = [];
        for (const face of this.facesOf(family, weights)) {
            const head = await this.storage.headObject(
                googleFontObjectKey(family, face),
            );
            if (!head) missing.push(face);
        }
        return missing;
    }

    private async fetchText(url: string): Promise<string | null> {
        const res = await this.fetchAllowed(url, MAX_CSS_BYTES, {
            "user-agent": BROWSER_UA,
        });
        if (!res || !/^text\/css\b/.test(res.contentType)) return null;
        return res.body.toString("utf8");
    }

    /** One woff2 file, or null when the answer is not one, or too large. */
    private async fetchFont(url: string): Promise<Uint8Array | null> {
        const res = await this.fetchAllowed(url, MAX_FONT_FILE_BYTES, {});
        if (!res) return null;
        const magic = res.body.subarray(0, 4).toString("latin1");
        if (res.contentType !== "font/woff2" || magic !== "wOF2") {
            this.logger.warn(`font_mirror_refused reason=not_woff2 url=${url}`);
            return null;
        }
        return new Uint8Array(res.body);
    }

    private async fetchAllowed(
        url: string,
        maxBytes: number,
        headers: Record<string, string>,
    ): Promise<{ body: Buffer; contentType: string } | null> {
        let host: string;
        try {
            host = new URL(url).hostname;
        } catch {
            return null;
        }
        if (!FONT_HOSTS.has(host)) {
            this.logger.warn(`font_mirror_refused reason=host host=${host}`);
            return null;
        }
        const res = await strictFetch(
            url,
            { timeoutMs: FONT_FETCH_TIMEOUT_MS, maxBytes, headers },
            this.deps,
        );
        if (!res.ok || res.status !== 200) return null;
        if (res.truncated) {
            this.logger.warn(`font_mirror_refused reason=too_large url=${url}`);
            return null;
        }
        const contentType = (res.headers["content-type"] ?? "")
            .split(";")[0]
            .trim()
            .toLowerCase();
        return { body: res.body, contentType };
    }
}
