// @vitest-environment jsdom
/**
 * The code step's wait after a refused Resend (F3-4): past the day's cap the
 * server waits hours, so the step says to try again tomorrow and counts
 * nothing down; a short wait still counts down.
 */
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CodeClient } from "@/lib/sign-in-code";

import {
    button,
    draw,
    host,
    press,
    setUp,
    tearDown,
    text,
} from "../billing-profiles/test-kit";

import { CodeStep } from "./code-step";

function refusing(retryAfter: string): CodeClient {
    return {
        send: vi.fn().mockResolvedValue({
            error: { code: "TOO_MANY_REQUESTS", status: 429 },
            retryAfter,
        }),
        check: vi.fn().mockResolvedValue({ error: null }),
    };
}

function step(client: CodeClient) {
    draw(
        <CodeStep
            email="asha@example.com"
            doneLine="Taking you to Saroh…"
            resendAfterSeconds={0}
            onChangeEmail={vi.fn()}
            onDone={vi.fn()}
            client={client}
        />,
    );
}

beforeEach(setUp);
afterEach(() => {
    tearDown();
    vi.clearAllMocks();
});

describe("the code step's wait after a refused Resend", () => {
    it("a 20-hour wait says try again tomorrow, with no countdown", async () => {
        step(refusing(String(20 * 3600)));
        await press(button("Resend code", host));
        await act(async () => {
            await new Promise((r) => setTimeout(r, 10));
        });
        expect(text(host)).toContain("try again tomorrow");
        expect(text(host)).not.toMatch(/Resend code in/);
        expect(
            (button("Try again tomorrow", host) as HTMLButtonElement).disabled,
        ).toBe(true);
    });

    it("a 30-second wait still counts down", async () => {
        step(refusing("30"));
        await press(button("Resend code", host));
        await act(async () => {
            await new Promise((r) => setTimeout(r, 10));
        });
        expect(text(host)).toMatch(/Resend code in (30|29)s/);
    });
});
