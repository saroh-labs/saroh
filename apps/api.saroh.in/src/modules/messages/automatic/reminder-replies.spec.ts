import type { Prisma } from "@saroh/database";

import { applyReminderReply, replyOf } from "./reminder-replies";

describe("reminder quick replies", () => {
    it("knows its two buttons, whatever the apostrophe", () => {
        expect(replyOf("I'm coming")).toBe("coming");
        expect(replyOf("I’m coming")).toBe("coming");
        expect(replyOf("Can't make it")).toBe("cant");
        expect(replyOf("hello")).toBeNull();
        expect(replyOf(null)).toBeNull();
    });

    it("looks the reminder up in the reply's own thread only (review L4)", async () => {
        const findFirst = jest.fn().mockResolvedValue(null);
        const tx = {
            conversationMessage: { findFirst },
        } as unknown as Prisma.TransactionClient;
        await expect(
            applyReminderReply(tx, {
                organizationId: "org_1",
                conversationId: "conv_1",
                contextId: "wamid.1",
                words: "I'm coming",
                at: new Date(),
            }),
        ).resolves.toBeNull();
        expect(findFirst).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    organizationId: "org_1",
                    conversationId: "conv_1",
                    externalId: "wamid.1",
                }),
            }),
        );
    });
});
