// Messages › Settings (DEC-306, U4): what the quick reply and team
// settings routes accept, checked with the global ValidationPipe's options.
import "reflect-metadata";

import { BadRequestException, ValidationPipe } from "@nestjs/common";

import { validationPipeOptions } from "../../../common/validation";
import {
    CreateQuickReplyDto,
    MessagesSettingsDto,
    UpdateQuickReplyDto,
} from "./dto";

const pipe = new ValidationPipe(validationPipeOptions);

function check<T>(type: new () => T, body: unknown): Promise<T> {
    return pipe.transform(body, { type: "body", metatype: type }) as Promise<T>;
}

describe("a quick reply", () => {
    it("keeps the shortcut without its slash, in lower case", async () => {
        const dto = await check(CreateQuickReplyDto, {
            shortcut: " /Trial ",
            body: " Your first class is free! ",
        });
        expect(dto).toMatchObject({
            shortcut: "trial",
            body: "Your first class is free!",
        });
    });

    it.each([
        ["", "an empty shortcut"],
        ["/", "a slash alone"],
        ["free trial", "a space"],
        ["-trial", "a dash first"],
        ["a".repeat(31), "31 letters"],
    ])("refuses %j (%s)", async (shortcut) => {
        await expect(
            check(CreateQuickReplyDto, { shortcut, body: "Hi" }),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("needs words, at most WhatsApp's 4096", async () => {
        await expect(
            check(CreateQuickReplyDto, { shortcut: "hi", body: "   " }),
        ).rejects.toBeInstanceOf(BadRequestException);
        await expect(
            check(CreateQuickReplyDto, {
                shortcut: "hi",
                body: "x".repeat(4097),
            }),
        ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("an edit may change either half, and nothing else", async () => {
        await expect(
            check(UpdateQuickReplyDto, { body: "Hello" }),
        ).resolves.toMatchObject({ body: "Hello" });
        await expect(
            check(UpdateQuickReplyDto, { organizationId: "org_b" }),
        ).rejects.toBeInstanceOf(BadRequestException);
    });
});

describe("the team settings", () => {
    const ok = {
        assignMode: "ROTATION",
        alertAfterMinutes: 10,
        awayOn: true,
        awayMessage: "  We're closed now.  ",
    };

    it("take the whole set, trimmed", async () => {
        await expect(check(MessagesSettingsDto, ok)).resolves.toMatchObject({
            ...ok,
            awayMessage: "We're closed now.",
        });
    });

    it("take no alert as null", async () => {
        await expect(
            check(MessagesSettingsDto, { ...ok, alertAfterMinutes: null }),
        ).resolves.toMatchObject({ alertAfterMinutes: null });
    });

    it.each([
        [{ assignMode: "RANDOM" }, "an unknown way to assign"],
        [{ alertAfterMinutes: 0 }, "no minutes"],
        [{ alertAfterMinutes: 1441 }, "more than a day"],
        [{ alertAfterMinutes: 2.5 }, "part of a minute"],
        [{ alertAfterMinutes: "10" }, "minutes as text"],
        [{ alertAfterMinutes: undefined }, "the alert left out"],
        [{ awayOn: "false" }, "a switch as text"],
        [{ awayMessage: "x".repeat(1001) }, "a long away message"],
    ])("refuse %j (%s)", async (change) => {
        await expect(
            check(MessagesSettingsDto, { ...ok, ...change }),
        ).rejects.toBeInstanceOf(BadRequestException);
    });
});
