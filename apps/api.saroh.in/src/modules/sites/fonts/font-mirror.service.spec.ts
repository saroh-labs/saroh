import { isKnownFontFamily, weightProblem } from "@saroh/block-contract";
import type { Job } from "@saroh/database";
import { createMemoryStorage } from "@saroh/object-storage";

import type {
    StrictDeps,
    TransportRequest,
    TransportResponse,
} from "../../../common/net/ssrf";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { FakeJobQueue } from "../../jobs/job-queue.port";
import { mediaStorages } from "../../media/object-storage.provider";
import { FixedWindowRateLimiter } from "../../rate-limits/fixed-window";
import {
    FontMirrorService,
    MAX_FONT_FILE_BYTES,
    parseFontCss,
    SITE_FONT_MIRROR_TYPE,
} from "./font-mirror.service";

jest.mock("../site-access", () => ({
    assertSiteInOrg: jest.fn(() => Promise.resolve()),
}));
jest.mock("../../organizations/organization-policy", () => ({
    authorize: jest.fn(),
}));

const BASE = "https://media.example.com";
const WOFF2 = Buffer.concat([Buffer.from("wOF2"), Buffer.alloc(60, 1)]);
const LATIN =
    "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";

/** Google's stylesheet for Playfair Display 400 and 700, latin and latin-ext. */
function css(fileHost = "fonts.gstatic.com"): string {
    return [400, 700]
        .flatMap((w) =>
            ["latin-ext", "latin", "cyrillic"].map(
                (subset) => `/* ${subset} */
@font-face {
  font-family: 'Playfair Display';
  font-style: normal;
  font-weight: ${w};
  font-display: swap;
  src: url(https://${fileHost}/s/playfair/${w}-${subset}.woff2) format('woff2');
  unicode-range: ${subset === "latin" ? LATIN : "U+0100-02BA"};
}`,
            ),
        )
        .join("\n");
}

type Answer = Partial<TransportResponse> | "fail";

function setup(answer: (url: URL) => Answer = () => ({})) {
    const storage = createMemoryStorage({ publicBaseUrl: BASE });
    const queue = new FakeJobQueue();
    const fonts = new FontMirrorService(mediaStorages(storage, null), queue);
    const requests: string[] = [];
    const deps: StrictDeps = {
        resolve: () => Promise.resolve([{ address: "142.250.1.1", family: 4 }]),
        transport: (r: TransportRequest) => {
            requests.push(r.url.toString());
            const a = answer(r.url);
            if (a === "fail") return Promise.reject(new Error("down"));
            const isCss = r.url.hostname === "fonts.googleapis.com";
            return Promise.resolve({
                status: 200,
                headers: {
                    "content-type": isCss
                        ? "text/css; charset=utf-8"
                        : "font/woff2",
                },
                body: isCss ? Buffer.from(css()) : WOFF2,
                truncated: false,
                ...a,
            });
        },
    };
    fonts.deps = deps;
    fonts.queued = new FixedWindowRateLimiter(1, 600_000);
    return { fonts, storage, queue, requests };
}

describe("FontMirrorService (DEC-295)", () => {
    it("parses Google's stylesheet into faces by subset", () => {
        const faces = parseFontCss(css());
        expect(faces).toHaveLength(6);
        expect(faces[1]).toMatchObject({
            subset: "latin",
            weight: 400,
            style: "normal",
            url: "https://fonts.gstatic.com/s/playfair/400-latin.woff2",
            unicodeRange: LATIN,
        });
    });

    it("backs the text styles' family check with the catalogue", async () => {
        const { fonts } = setup();
        await fonts.onModuleInit();
        expect(isKnownFontFamily("Playfair Display")).toBe(true);
        expect(isKnownFontFamily("Comic Hacker Sans")).toBe(false);
        // The pairs' families stay known.
        expect(isKnownFontFamily("Fraunces")).toBe(true);
        expect(weightProblem("Playfair Display", 300)).toMatch(
            /nearest is 400/,
        );
        expect(weightProblem("Playfair Display", 600)).toBeNull();
        await expect(fonts.known("Comic Hacker Sans")).resolves.toBeUndefined();
    });

    it("mirrors a weight a text style sets, beside regular and bold", async () => {
        const { fonts, storage } = setup((url) =>
            url.hostname === "fonts.googleapis.com"
                ? {
                      body: Buffer.from(
                          css().replace(
                              /font-weight: 700/g,
                              "font-weight: 600",
                          ) + css(),
                      ),
                  }
                : {},
        );
        await expect(fonts.mirror("Playfair Display", [600])).resolves.toBe(
            true,
        );
        expect(storage.listKeys()).toContain(
            "fonts/google/playfair-display/600-normal-latin.woff2",
        );
    });

    it("stores each file once, and a second site reuses it without a fetch", async () => {
        const { fonts, storage, requests } = setup();
        await expect(fonts.mirror("Playfair Display")).resolves.toBe(true);
        const keys = storage.listKeys().sort();
        expect(keys).toEqual([
            "fonts/google/playfair-display/400-normal-latin-ext.woff2",
            "fonts/google/playfair-display/400-normal-latin.woff2",
            "fonts/google/playfair-display/700-normal-latin-ext.woff2",
            "fonts/google/playfair-display/700-normal-latin.woff2",
        ]);
        // The stylesheet once, then the four files (no cyrillic).
        expect(requests).toHaveLength(5);
        expect(requests[0]).toBe(
            "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&display=swap",
        );

        requests.length = 0;
        await expect(fonts.mirror("Playfair Display")).resolves.toBe(true);
        expect(requests).toEqual([]);
    });

    it("refuses a file on a host that is not Google's font host", async () => {
        const { fonts, storage, requests } = setup((url) =>
            url.hostname === "fonts.googleapis.com"
                ? { body: Buffer.from(css("evil.example.com")) }
                : {},
        );
        await expect(fonts.mirror("Playfair Display")).resolves.toBe(false);
        expect(requests.map((u) => new URL(u).hostname)).not.toContain(
            "evil.example.com",
        );
        expect(storage.listKeys()).toEqual([]);
    });

    it("refuses an oversized file", async () => {
        const { fonts, storage } = setup((url) =>
            url.hostname === "fonts.gstatic.com"
                ? {
                      body: WOFF2.subarray(0, 8),
                      truncated: true,
                  }
                : {},
        );
        expect(MAX_FONT_FILE_BYTES).toBeLessThanOrEqual(2 * 1024 * 1024);
        await expect(fonts.mirror("Playfair Display")).resolves.toBe(false);
        expect(storage.listKeys()).toEqual([]);
    });

    it("refuses a file that is not woff2, by type or by its bytes", async () => {
        const byType = setup((url) =>
            url.hostname === "fonts.gstatic.com"
                ? { headers: { "content-type": "font/ttf" } }
                : {},
        );
        await expect(byType.fonts.mirror("Playfair Display")).resolves.toBe(
            false,
        );
        expect(byType.storage.listKeys()).toEqual([]);

        const byBytes = setup((url) =>
            url.hostname === "fonts.gstatic.com"
                ? { body: Buffer.from("<html>not a font</html>") }
                : {},
        );
        await expect(byBytes.fonts.mirror("Playfair Display")).resolves.toBe(
            false,
        );
        expect(byBytes.storage.listKeys()).toEqual([]);
    });

    it("Google unreachable: the choice is queued, and the job retries until it lands", async () => {
        let down = true;
        const { fonts, queue, storage } = setup(() => (down ? "fail" : {}));
        await fonts.prepare({ heading: { family: "Playfair Display" } });
        expect(queue.jobs.map((j) => j.type)).toEqual([SITE_FONT_MIRROR_TYPE]);

        const job = { payload: { family: "Playfair Display" } } as Job;
        await expect(fonts.handle(job)).rejects.toThrow(/not all mirrored/);
        down = false;
        await expect(fonts.handle(job)).resolves.toBeUndefined();
        expect(storage.listKeys()).toHaveLength(4);

        // Mirrored now: saving again queues nothing.
        await fonts.prepare({ heading: { family: "Playfair Display" } });
        expect(queue.jobs).toHaveLength(1);
    });

    it("preparing a font for a site queues the mirror and never fetches inline", async () => {
        const { fonts, queue, requests } = setup();
        fonts.limiter = new FixedWindowRateLimiter(60, 60_000);
        const ctx = { organizationId: "org_1" } as OrganizationContext;
        const first = await fonts.prepareForSite(
            ctx,
            "site_1",
            "Playfair Display",
        );
        expect(first.ready).toBe(false);
        expect(first.files?.family).toBe("Playfair Display");
        expect(requests).toEqual([]);
        expect(queue.jobs.map((j) => j.type)).toEqual([SITE_FONT_MIRROR_TYPE]);

        // Once the job has stored the files, the font is ready at once.
        await fonts.handle(queue.jobs[0] as unknown as Job);
        const again = await fonts.prepareForSite(
            ctx,
            "site_1",
            "Playfair Display",
        );
        expect(again.ready).toBe(true);
        expect(queue.jobs).toHaveLength(1);
    });

    it("asking again while a family is being prepared queues no second job", async () => {
        const { fonts, queue } = setup(() => "fail");
        fonts.limiter = new FixedWindowRateLimiter(60, 60_000);
        const ctx = { organizationId: "org_1" } as OrganizationContext;
        for (let i = 0; i < 5; i++) {
            await fonts.prepareForSite(ctx, "site_1", "Playfair Display");
        }
        await fonts.prepare({ heading: { family: "Playfair Display" } });
        expect(queue.jobs).toHaveLength(1);
        // Another family gets its own job.
        await fonts.prepareForSite(ctx, "site_1", "Lora");
        expect(queue.jobs).toHaveLength(2);
    });

    it("a publication's files are same-origin paths, never Google's", async () => {
        const { fonts } = setup();
        await fonts.onModuleInit();
        const files = fonts.filesFor({
            heading: { family: "Playfair Display" },
            body: { family: "Playfair Display" },
        });
        expect(files).toHaveLength(1);
        expect(files[0].category).toBe("serif");
        expect(files[0].faces).toHaveLength(4);
        for (const face of files[0].faces) {
            expect(face.url).toMatch(
                /^\/_fonts\/google\/playfair-display\/\d+-normal-latin(-ext)?\.woff2$/,
            );
        }
        expect(fonts.filesFor(undefined)).toEqual([]);
    });
});
