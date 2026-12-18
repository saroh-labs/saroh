// The private buckets from env: set, a private R2 bucket; unset, the public
// bucket as before, with one warning naming the variables.
jest.mock("../../env", () => ({ env: {} }));

import type { Logger } from "@nestjs/common";

import { env } from "../../env";
import { createPrivateStorages } from "./object-storage.provider";

const vars = env as Record<string, string | undefined>;

function logger() {
    return { log: jest.fn(), warn: jest.fn() } as unknown as Logger & {
        warn: jest.Mock;
    };
}

describe("createPrivateStorages", () => {
    beforeEach(() => {
        for (const key of Object.keys(vars)) delete vars[key];
    });

    it("unset: none, and one warning naming the variables", () => {
        const log = logger();
        expect(createPrivateStorages(log, false)).toEqual({
            main: null,
            global: null,
        });
        expect(log.warn).toHaveBeenCalledTimes(1);
        expect(log.warn.mock.calls[0][0]).toMatch(/R2_PRIVATE_BUCKET/);
        expect(log.warn.mock.calls[0][0]).not.toMatch(
            /R2_GLOBAL_PRIVATE_BUCKET and/,
        );
    });

    it("set: a private bucket with no public address, no warning", () => {
        Object.assign(vars, {
            R2_ENDPOINT: "https://account.r2.test",
            R2_PRIVATE_BUCKET: "private",
            R2_PRIVATE_ACCESS_KEY_ID: "id",
            R2_PRIVATE_SECRET_ACCESS_KEY: "secret",
        });
        const log = logger();
        const privates = createPrivateStorages(log, false);
        expect(privates.main).not.toBeNull();
        expect(() => privates.main?.getPublicUrl("org/o/k.zip")).toThrow();
        expect(privates.global).toBeNull();
        expect(log.warn).not.toHaveBeenCalled();
    });

    it("warns for Global's when the Global bucket is set and its private one isn't", () => {
        Object.assign(vars, {
            R2_ENDPOINT: "https://account.r2.test",
            R2_PRIVATE_BUCKET: "private",
            R2_PRIVATE_ACCESS_KEY_ID: "id",
            R2_PRIVATE_SECRET_ACCESS_KEY: "secret",
        });
        const log = logger();
        createPrivateStorages(log, true);
        expect(log.warn.mock.calls[0][0]).toMatch(
            /^Object storage: R2_GLOBAL_PRIVATE_BUCKET not set/,
        );
    });

    it("refuses half a set", () => {
        vars.R2_PRIVATE_BUCKET = "private";
        expect(() => createPrivateStorages(logger(), false)).toThrow(
            /key pair and R2_ENDPOINT/,
        );
    });
});
