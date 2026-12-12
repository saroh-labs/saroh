// @vitest-environment jsdom
import { blockFamilies, SECTION_TYPES } from "@saroh/block-contract";
import { act, createElement } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { withVariant } from "@/components/sites/section-fields/variant-field";
import type { Section } from "@/lib/sites/service";
import type { SiteStyle } from "@/lib/sites/style";

import { familyOf, switchSectionType } from "./family-fields";
import { FamilySwitch } from "./family-switch";
import type { EditorDraft } from "./use-editor-draft";
import { useEditorDraft } from "./use-editor-draft";
import type { EditorUndo } from "./use-undo";
import { forgetCarriedHistory, useUndo } from "./use-undo";

// Nothing here saves: the autosave's timer is never run.
vi.mock("@/lib/sites/actions", () => ({ saveDraftSections: vi.fn() }));
vi.mock("@/lib/forms/actions", () => ({ ensureFormForSection: vi.fn() }));
vi.mock("@saroh/ui/toast", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    showUndo: vi.fn(() => "t"),
    dismissToast: vi.fn(),
}));

const FAMILIES = blockFamilies(SECTION_TYPES);

const HOURS: Section = {
    key: "hours-1",
    type: "hours",
    contractVersion: 1,
    content: {
        title: "When we're open",
        storeId: "store-1",
        showClosed: false,
        anchor: "hours",
    },
};

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
});
afterEach(() => {
    act(() => root.unmount());
    host.remove();
    forgetCarriedHistory();
});

describe("switchSectionType", () => {
    it("Hours as Visit us keeps the key, the place, the title and the frame", () => {
        const { section, dropped } = switchSectionType(HOURS, "visitUs");
        expect(section.type).toBe("visitUs");
        expect(section.key).toBe("hours-1");
        expect(section.content).toMatchObject({
            title: "When we're open",
            storeId: "store-1",
            anchor: "hours",
        });
        expect(dropped).toEqual(["closed days"]);
    });

    it("carries a title to Talk to us's heading, and drops the place", () => {
        const { section, dropped } = switchSectionType(HOURS, "contact");
        expect(section.content).toMatchObject({ heading: "When we're open" });
        expect(dropped).toEqual(["the chosen place", "closed days"]);
    });

    it("a layout never moves to another block", () => {
        const plans = {
            key: "p",
            type: "plans",
            contractVersion: 1,
            content: {
                title: "Ways in",
                variant: "compare",
                buttonLabel: "Join",
            },
        } as Section;
        const { section } = switchSectionType(plans, "packs");
        expect(section.content).toEqual({
            title: "Ways in",
            buttonLabel: "Join",
        });
    });

    it("offers a family only for a block with more than one layout here", () => {
        expect(familyOf("hours", FAMILIES)?.head).toBe("visitUs");
        expect(familyOf("plans", FAMILIES)?.head).toBe("plans");
        expect(familyOf("hero", FAMILIES)).toBeUndefined();
        const noPacks = blockFamilies(
            SECTION_TYPES.filter((t) => t !== "packs"),
        );
        expect(familyOf("plans", noPacks)).toBeUndefined();
    });
});

describe("FamilySwitch", () => {
    it("asks first, naming what drops, then switches", async () => {
        const onSwitch = vi.fn();
        act(() =>
            root.render(
                createElement(FamilySwitch, {
                    section: HOURS,
                    families: FAMILIES,
                    onSwitch,
                }),
            ),
        );
        expect(host.textContent).toContain("Show Visit us as");
        const visit = Array.from(
            host.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
        ).find((b) => b.textContent === "Address and hours");
        act(() => visit?.click());
        expect(onSwitch).not.toHaveBeenCalled();
        const dialog = document.querySelector(
            '[role="alertdialog"], [role="dialog"]',
        );
        expect(dialog?.textContent).toContain("closed days");
        const confirm = Array.from(
            dialog?.querySelectorAll<HTMLButtonElement>("button") ?? [],
        ).find((b) => b.textContent.includes("Show as Address and hours"));
        await act(() => {
            confirm?.click();
            return Promise.resolve();
        });
        expect(onSwitch).toHaveBeenCalledWith("visitUs");
    });
});

/** One look for the whole run: Undo counts a new object as a change. */
const STYLE = { colours: {}, scalars: {} } as unknown as SiteStyle;

/** The draft and its Undo, as the editor holds them. */
interface Held {
    draft: EditorDraft;
    undo: EditorUndo;
}

function Probe({ report }: { report: (h: Held) => void }) {
    const draft = useEditorDraft({
        siteId: "s",
        pageId: "p",
        siteName: "Site",
        initialSections: [HOURS],
        initialRevision: 1,
        publishing: false,
        recordSaved: () => undefined,
        refreshFlags: () => Promise.resolve(),
        selectedIndexNow: () => 0,
    });
    const undo = useUndo({
        sections: draft.sections,
        restoreSections: draft.restoreSections,
        removeAt: draft.removeAt,
        moveTo: draft.moveTo,
        toggleHidden: draft.toggleHidden,
        style: STYLE,
        setStyle: () => undefined,
        resetStyle: () => undefined,
        setSelectedIndex: () => undefined,
    });
    report({ draft, undo });
    return null;
}

describe("in the draft, through Undo", () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    function render(): () => Held {
        let held: Held | null = null;
        act(() =>
            root.render(
                createElement(Probe, {
                    report: (h) => {
                        held = h;
                    },
                }),
            ),
        );
        return () => held as unknown as Held;
    }

    it("a switch keeps the section's place and key, and Undo brings Hours back", () => {
        const h = render();
        act(() => h().draft.replaceSectionType(0, "visitUs"));
        expect(h().draft.sections).toHaveLength(1);
        expect(h().draft.sections[0]).toMatchObject({
            key: "hours-1",
            type: "visitUs",
        });
        act(() => h().undo.undo());
        expect(h().draft.sections[0]).toEqual(HOURS);
    });

    it("a picked layout is the section's variant, and Undo takes it back", () => {
        const h = render();
        const before = h().draft.sections[0];
        act(() => h().draft.replaceAt(0, withVariant(before, "default")));
        expect(
            (h().draft.sections[0].content as { variant?: string }).variant,
        ).toBe("default");
        act(() => h().undo.undo());
        expect(h().draft.sections[0]).toEqual(before);
    });
});
