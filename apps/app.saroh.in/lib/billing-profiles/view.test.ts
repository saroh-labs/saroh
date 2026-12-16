import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import type { OwnBillingProfile } from "./view";

const API_VIEW = path.resolve(
    __dirname,
    "../../../api.saroh.in/src/modules/billing/billing-profiles.service.ts",
);

/** The API sends these; the app has no use for them. */
const UNUSED_BY_THE_APP = ["createdAt", "updatedAt"];

/**
 * Every key of the app's type: `Required` fails a missing one, the literal
 * an extra one, so this list is the type's.
 */
const sample: Required<OwnBillingProfile> = {
    id: "",
    legalName: "",
    gstin: null,
    gstState: null,
    addressLine1: null,
    addressLine2: null,
    city: null,
    postalCode: null,
    billingEmail: "",
    phone: null,
    country: "",
    taxId: null,
    businesses: 0,
};

/** The keys of the API's `BillingProfileView`, read from its source. */
function apiViewKeys(): string[] {
    const src = readFileSync(API_VIEW, "utf8");
    const body = /export interface BillingProfileView \{([\s\S]*?)\n\}/.exec(
        src,
    )?.[1];
    if (!body) throw new Error("BillingProfileView not found in the API");
    return Array.from(body.matchAll(/^ {4}(\w+)\??:/gm), (m) => m[1]);
}

describe("OwnBillingProfile", () => {
    it("has every key of the API's BillingProfileView, and no other", () => {
        const api = apiViewKeys().filter((k) => !UNUSED_BY_THE_APP.includes(k));
        expect(api.length).toBeGreaterThan(5);
        expect(Object.keys(sample).sort()).toEqual(api.sort());
    });
});
