// @vitest-environment jsdom
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LinkSuggestions } from "@/lib/messages/conversation-link";

import { WhoIsThisButton } from "./who-is-this";

/**
 * "Who is this?" (WA17): the exact phone first, look-alike names after it,
 * "Someone new" last; nothing is linked until the person chooses.
 */

const SUGGESTIONS: LinkSuggestions = {
    conversation: {
        id: "cv1",
        phone: "+919000011122",
        profileName: "@rohan.runs",
        contactId: null,
    },
    candidates: [
        {
            contactId: "c1",
            name: "Rohan Mehta",
            email: null,
            phone: "+91 90000 11122",
            matchedOn: "phone",
        },
        {
            contactId: "c2",
            name: "Rohan Kapoor",
            email: "rohan.k@example.com",
            phone: null,
            matchedOn: "name",
        },
    ],
};

const linked = vi.fn(() => Promise.resolve());
const suggestions = vi.fn((_id: string, enabled: boolean) => ({
    data: enabled ? SUGGESTIONS : undefined,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
}));
vi.mock("@/lib/messages/use-conversation-link", () => ({
    useLinkSuggestions: (id: string, enabled: boolean) =>
        suggestions(id, enabled),
    useConversationLinked: () => linked,
}));
const linkConversation = vi.fn();
vi.mock("@/lib/messages/link-actions", () => ({
    linkConversation: (...args: unknown[]) =>
        linkConversation(...args) as unknown,
}));
vi.mock("@/lib/query/org", () => ({ useOrgId: () => "org_1" }));
const showError = vi.fn();
vi.mock("@saroh/ui/toast", () => ({
    showError: (...args: unknown[]) => showError(...args) as unknown,
    showSuccess: vi.fn(),
}));

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    linkConversation.mockReset();
    linked.mockClear();
    showError.mockReset();
});

afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = "";
});

const dialog = () => document.body.querySelector<HTMLElement>("[role=dialog]");

async function press(el: Element | null | undefined) {
    if (!(el instanceof HTMLElement)) throw new Error("Nothing to press");
    await act(async () => {
        el.click();
        await Promise.resolve();
    });
}

function button(name: string) {
    return Array.from(document.body.querySelectorAll("button")).find(
        (b) => b.textContent.trim() === name,
    );
}

async function submit() {
    await act(async () => {
        dialog()?.querySelector("form")?.requestSubmit();
        await new Promise((r) => setTimeout(r, 0));
    });
}

async function open(onLinked = vi.fn()) {
    act(() =>
        root.render(
            <WhoIsThisButton conversationId="cv1" onLinked={onLinked} />,
        ),
    );
    await press(button("Who is this?"));
    return onLinked;
}

describe("Who is this?", () => {
    it("reads nothing until opened, then lists the phone match first", async () => {
        act(() => root.render(<WhoIsThisButton conversationId="cv1" />));
        expect(suggestions).toHaveBeenLastCalledWith("cv1", false);
        await press(button("Who is this?"));
        expect(dialog()?.textContent).toContain("Who is @rohan.runs?");
        const labels = Array.from(
            dialog()?.querySelectorAll("label") ?? [],
        ).map((l) => l.textContent);
        expect(labels[0]).toContain("Rohan Mehta");
        expect(labels[0]).toContain("Same number");
        expect(labels[1]).toContain("Similar name");
        expect(labels[2]).toContain("Someone new");
        expect(linkConversation).not.toHaveBeenCalled();
    });

    it("links the chosen customer", async () => {
        linkConversation.mockResolvedValue({
            ok: true,
            data: { conversationId: "cv1", contactId: "c2" },
        });
        const onLinked = await open();
        await press(dialog()?.querySelector('[role=radio][value="c2"]'));
        await submit();
        expect(linkConversation).toHaveBeenCalledWith(
            "cv1",
            { contactId: "c2" },
            "org_1",
        );
        expect(linked).toHaveBeenCalled();
        expect(onLinked).toHaveBeenCalledWith("c2");
    });

    it("asks for a name before adding someone new", async () => {
        await open();
        await press(dialog()?.querySelector('[role=radio][value="__new__"]'));
        await submit();
        expect(linkConversation).not.toHaveBeenCalled();
        expect(dialog()?.textContent).toContain("Give them a name.");
    });
});

describe("candidateWhy", () => {
    it("calls a website visitor's number what they typed, never the same number", async () => {
        const { candidateWhy } =
            await import("@/lib/messages/conversation-link");
        expect(
            candidateWhy({
                contactId: "c3",
                name: "Meera",
                email: null,
                phone: "+91 90000 33344",
                matchedOn: "typed",
            }),
        ).toBe("The number they typed · +91 90000 33344");
    });
});
