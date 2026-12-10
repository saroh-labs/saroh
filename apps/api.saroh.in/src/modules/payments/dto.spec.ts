// What the refund route accepts (B8), checked with the same validator the
// global ValidationPipe runs.
import "reflect-metadata";

import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import { ConnectProviderDto, RefundOrderDto, WebhookSecretDto } from "./dto";
import { WEBHOOK_SECRET_EMPTY } from "./webhook-secret";

async function refused(body: unknown): Promise<string[]> {
    return (await validate(plainToInstance(RefundOrderDto, body)))
        .map((e) => e.property)
        .sort();
}

describe("a refund by line, as before B8", () => {
    it("needs no reason, and takes an empty one", async () => {
        expect(await refused({})).toEqual([]);
        expect(
            await refused({ lines: [{ itemId: "i1", quantity: 1 }] }),
        ).toEqual([]);
        expect(await refused({ reason: "" })).toEqual([]);
        expect(await refused({ reason: "Quality" })).toEqual([]);
    });
});

describe("another amount (kind goodwill)", () => {
    it("takes an amount with up to two decimals and a reason", async () => {
        expect(
            await refused({ kind: "goodwill", amount: "50", reason: "Late" }),
        ).toEqual([]);
        expect(
            await refused({
                kind: "goodwill",
                amount: "49.50",
                reason: "Goodwill",
            }),
        ).toEqual([]);
    });

    it("refuses it with no reason, or a blank one (400)", async () => {
        expect(await refused({ kind: "goodwill", amount: "50" })).toEqual([
            "reason",
        ]);
        expect(
            await refused({ kind: "goodwill", amount: "50", reason: "   " }),
        ).toEqual(["reason"]);
    });

    it("refuses it with no amount, or one that isn't money", async () => {
        expect(await refused({ kind: "goodwill", reason: "Late" })).toEqual([
            "amount",
        ]);
        for (const amount of ["-5", "5.001", "abc", "1e3"]) {
            expect(
                await refused({ kind: "goodwill", amount, reason: "Late" }),
            ).toEqual(["amount"]);
        }
    });

    it("refuses an unknown kind", async () => {
        expect(await refused({ kind: "gift" })).toEqual(["kind"]);
    });
});

describe("a connect's webhook signing secret (DEC-063)", () => {
    async function errors(
        body: unknown,
        dto: new () => object = ConnectProviderDto,
    ) {
        const found = await validate(plainToInstance(dto, body));
        return found.map((e) => ({
            property: e.property,
            messages: Object.values(e.constraints ?? {}),
        }));
    }
    const razorpay = {
        provider: "razorpay",
        keyId: "rzp_live_AbC123",
        keySecret: "super-secret-value",
    };

    it("lets Razorpay through without one: the service refuses it when none is stored", async () => {
        for (const webhookSecret of [undefined, "", "   "]) {
            expect(await errors({ ...razorpay, webhookSecret })).toEqual([]);
        }
    });

    it("takes Razorpay with one, trimmed, and refuses what isn't text", async () => {
        expect(
            await errors({ ...razorpay, webhookSecret: "whsec_value" }),
        ).toEqual([]);
        const dto = plainToInstance(ConnectProviderDto, {
            ...razorpay,
            webhookSecret: "  whsec_value  ",
        });
        expect(dto.webhookSecret).toBe("whsec_value");
        const found = await errors({ ...razorpay, webhookSecret: 5 });
        expect(found.map((e) => e.property)).toEqual(["webhookSecret"]);
    });

    it("leaves Cashfree's optional — it signs with the key secret", async () => {
        const cashfree = {
            provider: "CASHFREE",
            keyId: "TEST1234app",
            keySecret: "cfsk_secret",
        };
        expect(await errors(cashfree)).toEqual([]);
        expect(await errors({ ...cashfree, webhookSecret: "" })).toEqual([]);
        expect(await errors({ ...cashfree, webhookSecret: "w" })).toEqual([]);
    });

    it("changing it alone needs one: trimmed, never empty, 1024 at most", async () => {
        for (const webhookSecret of [undefined, "", "   ", 5]) {
            const found = await errors({ webhookSecret }, WebhookSecretDto);
            expect(found.map((e) => e.property)).toEqual(["webhookSecret"]);
            expect(found[0].messages).toContain(WEBHOOK_SECRET_EMPTY);
        }
        expect(
            (
                await errors(
                    { webhookSecret: "x".repeat(1025) },
                    WebhookSecretDto,
                )
            ).length,
        ).toBe(1);
        expect(
            await errors({ webhookSecret: "  whsec_a  " }, WebhookSecretDto),
        ).toEqual([]);
        expect(
            plainToInstance(WebhookSecretDto, { webhookSecret: "  whsec_a  " })
                .webhookSecret,
        ).toBe("whsec_a");
    });
});
