import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { keepFresh } from "./check-in-tablet";

vi.mock("next/navigation", () => ({ useRouter: vi.fn() }));

describe("the desk's tablet", () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    it("keeps trying after a refresh that brought nothing new", async () => {
        const refresh = vi.fn();
        const stop = keepFresh(60_000, refresh, () => Promise.resolve(true));
        await vi.advanceTimersByTimeAsync(60_000);
        expect(refresh).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(60_000);
        expect(refresh).toHaveBeenCalledTimes(3);
        stop();
        await vi.advanceTimersByTimeAsync(120_000);
        expect(refresh).toHaveBeenCalledTimes(3);
    });

    it("never reloads while the site can't be reached, and picks up after", async () => {
        const refresh = vi.fn();
        let up = false;
        const stop = keepFresh(1_000, refresh, () => Promise.resolve(up));
        await vi.advanceTimersByTimeAsync(61_000);
        expect(refresh).not.toHaveBeenCalled();
        up = true;
        await vi.advanceTimersByTimeAsync(30_000);
        expect(refresh).toHaveBeenCalledTimes(1);
        stop();
    });
});
