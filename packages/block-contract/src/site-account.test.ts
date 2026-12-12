import { describe, expect, it } from "vitest";

import { accountOf, parseAccount } from "./site-account";
import { defaultSiteStyle, presetSiteStyle } from "./site-style";

describe("customer account layouts (KTD-8)", () => {
    it("is absent when nothing is chosen, so an untouched style stays byte-stable", () => {
        for (const none of [undefined, null, {}, { layout: null }]) {
            expect(parseAccount(none)).toEqual({
                ok: true,
                account: undefined,
            });
        }
        expect(JSON.stringify(presetSiteStyle({ account: {} }))).toBe(
            JSON.stringify(defaultSiteStyle()),
        );
    });

    it("keeps known layouts, drops unknown keys and refuses unknown values, naming the field", () => {
        expect(
            parseAccount({ layout: "overview", signIn: "beside", extra: 1 }),
        ).toEqual({
            ok: true,
            account: { layout: "overview", signIn: "beside" },
        });
        expect(parseAccount({ layout: "grid" })).toMatchObject({
            ok: false,
            field: "account.layout",
        });
        expect(parseAccount({ signIn: "popup" })).toMatchObject({
            ok: false,
            field: "account.signIn",
        });
        expect(parseAccount("tabs")).toMatchObject({
            ok: false,
            field: "account",
        });
    });

    it("is carried by a template's preset, and read leniently by the renderer", () => {
        expect(
            presetSiteStyle({ account: { layout: "tabs" } }).account,
        ).toEqual({ layout: "tabs" });
        expect(
            presetSiteStyle({ account: { layout: "x" } }),
        ).not.toHaveProperty("account");
        expect(accountOf({ layout: "menu" })).toEqual({ layout: "menu" });
        expect(accountOf({ layout: "from-a-later-build" })).toBeUndefined();
        expect(accountOf(undefined)).toBeUndefined();
    });
});
