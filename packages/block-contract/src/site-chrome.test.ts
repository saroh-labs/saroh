import { describe, expect, it } from "vitest";

import {
    ANNOUNCEMENT_MAX,
    CHROME_WORD_MAX,
    parseChrome,
    readChrome,
} from "./site-chrome";
import { defaultSiteStyle, presetSiteStyle } from "./site-style";

describe("header and footer layouts (KTD-6)", () => {
    it("is absent when nothing is chosen, so an untouched style stays byte-stable", () => {
        for (const none of [
            undefined,
            null,
            {},
            { announcement: { text: "  " } },
        ]) {
            expect(parseChrome(none)).toEqual({ ok: true, chrome: undefined });
        }
        expect(JSON.stringify(presetSiteStyle({}))).toBe(
            JSON.stringify(defaultSiteStyle()),
        );
    });

    it("keeps known layouts and refuses unknown ones", () => {
        expect(parseChrome({ header: "centred", footer: "band" })).toEqual({
            ok: true,
            chrome: { header: "centred", footer: "band" },
        });
        expect(parseChrome({ header: "mega" })).toMatchObject({
            ok: false,
            field: "chrome.header",
        });
        expect(parseChrome({ footer: 3 })).toMatchObject({
            ok: false,
            field: "chrome.footer",
        });
        expect(parseChrome("split")).toMatchObject({ ok: false });
    });

    it("keeps the announcement one line of plain text within its length", () => {
        expect(
            parseChrome({
                header: "announcement",
                announcement: { text: "  Second flush\n is in.\t", extra: 1 },
            }),
        ).toEqual({
            ok: true,
            chrome: {
                header: "announcement",
                announcement: { text: "Second flush is in." },
            },
        });
        expect(
            parseChrome({
                announcement: { text: "x".repeat(ANNOUNCEMENT_MAX + 1) },
            }),
        ).toMatchObject({ ok: false, field: "chrome.announcement.text" });
        expect(parseChrome({ announcement: { text: 5 } })).toMatchObject({
            ok: false,
        });
    });

    it("keeps a safe link and refuses a script one", () => {
        expect(
            parseChrome({
                announcement: {
                    text: "New bouquets",
                    link: { label: "See the bouquets", href: "/shop" },
                },
            }),
        ).toEqual({
            ok: true,
            chrome: {
                announcement: {
                    text: "New bouquets",
                    link: { label: "See the bouquets", href: "/shop" },
                },
            },
        });
        expect(
            parseChrome({
                announcement: {
                    text: "New bouquets",
                    link: { label: "Go", href: "javascript:alert(1)" },
                },
            }),
        ).toMatchObject({ ok: false, field: "chrome.announcement.link.href" });
    });

    it("rides a template preset, dropping what it would refuse", () => {
        expect(presetSiteStyle({ chrome: { footer: "line" } }).chrome).toEqual({
            footer: "line",
        });
        expect(presetSiteStyle({ chrome: { footer: "nope" } }).chrome).toBe(
            undefined,
        );
    });

    it("keeps the merchant's words one line within their length, blanks as today's (5 Dec)", () => {
        expect(
            parseChrome({
                words: {
                    action: "  Reserve\n a mat ",
                    hours: "   ",
                    visitUs: null,
                    mystery: "dropped",
                },
            }),
        ).toEqual({ ok: true, chrome: { words: { action: "Reserve a mat" } } });
        expect(parseChrome({ words: { hours: " " } })).toEqual({
            ok: true,
            chrome: undefined,
        });
        expect(
            parseChrome({ words: { talk: "x".repeat(CHROME_WORD_MAX + 1) } }),
        ).toMatchObject({ ok: false, field: "chrome.words.talk" });
        expect(parseChrome({ words: { call: 7 } })).toMatchObject({
            ok: false,
            field: "chrome.words.call",
        });
        expect(parseChrome({ words: ["Book"] })).toMatchObject({
            ok: false,
            field: "chrome.words",
        });
    });
});

describe("the header's main action (KTD-12)", () => {
    it("keeps book, shop and contact; auto is no key", () => {
        for (const action of ["book", "shop", "contact"] as const) {
            expect(parseChrome({ action })).toEqual({
                ok: true,
                chrome: { action },
            });
        }
        expect(parseChrome({ action: "auto" })).toEqual({
            ok: true,
            chrome: undefined,
        });
        expect(parseChrome({ header: "split", action: "auto" })).toEqual({
            ok: true,
            chrome: { header: "split" },
        });
    });

    it("refuses an unknown action at save", () => {
        expect(parseChrome({ action: "call" })).toMatchObject({
            ok: false,
            field: "chrome.action",
        });
        expect(parseChrome({ action: 1 })).toMatchObject({
            ok: false,
            field: "chrome.action",
        });
    });

    it("ignores an unknown action at read, keeping the layouts", () => {
        expect(readChrome({ header: "minimal", action: "call" })).toEqual({
            header: "minimal",
        });
        expect(readChrome({ action: "call" })).toBeUndefined();
        expect(readChrome({ header: "mega", action: "shop" })).toBeUndefined();
        expect(readChrome({ footer: "band", action: "shop" })).toEqual({
            footer: "band",
            action: "shop",
        });
    });
});

describe("the main action in the footer (owner, 10 Dec)", () => {
    it("stores only off; shown is no key", () => {
        expect(parseChrome({ footerAction: false })).toEqual({
            ok: true,
            chrome: { footerAction: false },
        });
        expect(parseChrome({ footerAction: true })).toEqual({
            ok: true,
            chrome: undefined,
        });
        expect(parseChrome({ footer: "band", footerAction: true })).toEqual({
            ok: true,
            chrome: { footer: "band" },
        });
    });

    it("refuses anything but a yes or a no", () => {
        for (const footerAction of ["no", 0, {}]) {
            expect(parseChrome({ footerAction })).toMatchObject({
                ok: false,
                field: "chrome.footerAction",
            });
        }
    });
});
