// @vitest-environment jsdom
/**
 * What members see, as it is edited: a late answer from the server never
 * takes back what is being typed, and Undo puts back what was there,
 * the check-in rule a style turned on included.
 */
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stage } from "@/components/commerce/product-settings/test-kit";
import type { CheckInLook, CheckInSettingsRead } from "@/lib/check-in/types";
import { RECOMMENDED_LOOK, RECOMMENDED_RULES } from "@/lib/check-in/words";

import { CheckInMembersScreen } from "./members-screen";

interface Held {
    data: CheckInSettingsRead | undefined;
    undo: (() => Promise<boolean>) | null;
}
const h = vi.hoisted(() => ({
    ...({ data: undefined, undo: null } as Held),
    save: vi.fn<(change: unknown) => Promise<unknown>>(),
}));
vi.mock("@/lib/check-in/use-check-in", () => ({
    useCheckInSettings: () => ({
        data: h.data,
        isError: false,
        refetch: () => Promise.resolve({ data: h.data }),
    }),
    useSaveCheckIn: () => ({ mutateAsync: h.save }),
    useNewPoster: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("@saroh/ui/toast", () => ({
    showError: vi.fn(),
    showSuccess: vi.fn(),
    showUndo: (_said: string, undo: () => Promise<boolean>) => {
        h.undo = undo;
    },
}));
vi.mock("@/components/sites/looks/site-faces", () => ({
    useSiteFaces: () => ({}),
}));
vi.mock("./check-in-frame", () => ({
    CheckInFrame: ({ children }: { children: React.ReactNode }) => children,
    ReadOnlyLine: () => null,
}));
vi.mock("./poster-art", () => ({
    PosterArt: () => null,
    scanLink: () => "",
    tabletLink: () => "",
}));

function make(look: CheckInLook = RECOMMENDED_LOOK): CheckInSettingsRead {
    return {
        settings: {
            ...RECOMMENDED_RULES,
            look,
            posterKey: "key",
            tabletKey: "tablet",
            canEdit: true,
        },
        origin: "https://iron.example.com",
        business: "Iron Yard",
        brand: null,
        siteLive: true,
    };
}
const withPoster = (p: Partial<CheckInLook["poster"]>): CheckInLook => ({
    ...RECOMMENDED_LOOK,
    poster: { ...RECOMMENDED_LOOK.poster, ...p },
});
const s = stage();
const draw = () => s.render(<CheckInMembersScreen />);
const words = (key: string) => {
    const el = document.querySelector<HTMLInputElement>(`input[id$="-${key}"]`);
    if (!el) throw new Error(`no ${key} field`);
    return el;
};
const headline = () => words("headline");
const type = (value: string) => s.type(headline(), value);
async function leave() {
    act(() => {
        headline().dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    await s.settle();
}

beforeEach(() => {
    s.mount();
    h.data = make();
    h.save.mockReset().mockResolvedValue({ ok: true });
    h.undo = null;
});
afterEach(() => s.unmount());

describe("editing what members see", () => {
    it("keeps the words being typed when the server answers", () => {
        draw();
        type("Scan he");
        // Another change, saved meanwhile (here or by someone else).
        h.data = make(withPoster({ showAddress: false, noPhone: "Ask us." }));
        draw();
        expect(headline().value).toBe("Scan he");
        expect(words("noPhone").value).toBe("Ask us.");
    });

    it("a save that fails keeps the words, to try again", async () => {
        h.save.mockResolvedValue({ ok: false, error: "No." });
        draw();
        type("Scan here");
        await leave();
        expect(headline().value).toBe("Scan here");
    });

    it("Undo puts back the words there were before typing", async () => {
        draw();
        type("Scan here");
        await leave();
        await act(async () => {
            await h.undo?.();
        });
        expect(headline().value).toBe(RECOMMENDED_LOOK.poster.headline);
        expect(h.save).toHaveBeenLastCalledWith({ look: RECOMMENDED_LOOK });
    });

    it("Undo keeps what was saved after it", async () => {
        draw();
        type("Scan here");
        await leave();
        const next = withPoster({ headline: "Scan here", size: "A5" });
        h.data = make(next);
        await act(async () => {
            await h.undo?.();
        });
        expect(h.save).toHaveBeenLastCalledWith({
            look: withPoster({ size: "A5" }),
        });
    });

    it("Undo turns the tablet back off", async () => {
        h.data = make(withPoster({ style: "kiosk" }));
        draw();
        s.press("Turn it on");
        await s.settle();
        expect(h.save.mock.calls[0]?.[0]).toMatchObject({ kiosk: true });
        await act(async () => {
            await h.undo?.();
        });
        expect(h.save.mock.calls[1]?.[0]).toMatchObject({ kiosk: false });
    });
});
