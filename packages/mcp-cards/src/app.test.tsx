import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Payload } from "./app";
import { appUrl, CardsApp, imageUrl, payloadOf } from "./app";
import type { Host } from "./bridge";
import { connect } from "./bridge";

const APP = "https://app.saroh.in";

const table: Payload = {
    appBase: APP,
    card: {
        kind: "table",
        data: {
            title: "Unpaid bills",
            columns: ["Customer", "Due"],
            numeric: [1],
            rows: [["Asha Rao", "₹3,200"]],
            hrefs: ["/billing/invoices/inv_1"],
        },
    },
};

const draft = {
    draftId: "d_1",
    tool: "cancel_booking",
    kind: "booking" as const,
    action: "edit" as const,
    status: "drafted" as const,
    targetId: "bk_1",
    targetName: "Rahul Verma",
    fields: [
        { field: "status", label: "Status", old: "Booked", new: "Cancelled" },
    ],
    missing: [],
    refusal: null,
    note: "The customer is told.",
    expiresAt: "2999-01-01T00:00:00.000Z",
};

/* eslint-disable @typescript-eslint/unbound-method -- the host's methods are mocks */
function fakeHost(overrides: Partial<Host> = {}): Host {
    return {
        callTool: vi.fn(),
        openLink: vi.fn().mockResolvedValue(undefined),
        say: vi.fn().mockResolvedValue(undefined),
        ...overrides,
    };
}

describe("payloadOf", () => {
    it("reads Saroh's card from _meta only", () => {
        expect(payloadOf({ _meta: { "saroh/card": table } })).toEqual(table);
        expect(
            payloadOf({ structuredContent: { card: table.card } }),
        ).toBeNull();
        expect(payloadOf(null)).toBeNull();
    });

    it("refuses a card whose app isn't on https or carries a path", () => {
        const bad = (appBase: string) =>
            payloadOf({ _meta: { "saroh/card": { ...table, appBase } } });
        expect(bad("http://app.saroh.in")).toBeNull();
        expect(bad("https://app.saroh.in/x")).toBeNull();
        expect(bad("javascript:alert(1)")).toBeNull();
    });

    it("draws a picture only from Saroh's media origins, over https", () => {
        const media = ["https://media.saroh.in"];
        expect(imageUrl(media, "https://media.saroh.in/p/1.webp")).toBe(
            "https://media.saroh.in/p/1.webp",
        );
        expect(imageUrl(media, "http://media.saroh.in/p/1.webp")).toBeNull();
        expect(imageUrl(media, "https://evil.example.com/p.webp")).toBeNull();
        expect(imageUrl(media, "javascript:alert(1)")).toBeNull();
        expect(
            imageUrl(undefined, "https://media.saroh.in/p/1.webp"),
        ).toBeNull();
    });

    it("links only to the app's own routes", () => {
        expect(appUrl(APP, "/contacts/c1")).toBe(`${APP}/contacts/c1`);
        expect(appUrl(APP, "//evil.example")).toBeNull();
        expect(appUrl(APP, "https://evil.example")).toBeNull();
    });
});

describe("CardsApp", () => {
    it("draws an answer card and opens its rows in Saroh through the host", () => {
        const host = fakeHost();
        render(<CardsApp host={host} initial={table} />);
        expect(screen.getByText("Asha Rao")).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole("link")[0]);
        expect(host.openLink).toHaveBeenCalledWith(
            `${APP}/billing/invoices/inv_1`,
        );
    });

    it("shows a loading card until a result comes", () => {
        render(<CardsApp host={fakeHost()} />);
        expect(screen.getByLabelText("Saroh, loading")).toBeInTheDocument();
    });

    it("follows the host's dark theme", () => {
        render(<CardsApp host={fakeHost()} initial={table} theme="dark" />);
        expect(document.documentElement).toHaveClass("dark");
    });

    it("confirms a draft through confirm_change, then shows the receipt", async () => {
        const host = fakeHost({
            callTool: vi.fn().mockResolvedValue({
                _meta: {
                    "saroh/card": {
                        appBase: APP,
                        card: {
                            kind: "result",
                            data: {
                                outcome: "done",
                                words: "Cancelled. The customer is told.",
                                canUndo: false,
                                open: null,
                                card: { ...draft, status: "confirmed" },
                            },
                        },
                    },
                },
            }),
        });
        render(
            <CardsApp
                host={host}
                initial={{ appBase: APP, card: { kind: "draft", data: draft } }}
            />,
        );
        expect(
            screen.getByText("Nothing is saved until you confirm."),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Cancel booking" }));
        expect(host.callTool).toHaveBeenCalledWith("confirm_change", {
            draft_id: "d_1",
        });
        await waitFor(() =>
            expect(
                screen.getByText(/Cancelled · Rahul Verma/),
            ).toBeInTheDocument(),
        );
    });

    it("says nothing was saved when Confirm can't reach Saroh", async () => {
        const host = fakeHost({
            callTool: vi.fn().mockRejectedValue(new Error("x")),
        });
        render(
            <CardsApp
                host={host}
                initial={{ appBase: APP, card: { kind: "draft", data: draft } }}
            />,
        );
        fireEvent.click(screen.getByRole("button", { name: "Cancel booking" }));
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Nothing was saved.",
        );
    });

    it("a team invite opens Saroh's Team instead of confirming (owner, 22 Dec)", () => {
        const host = fakeHost();
        render(
            <CardsApp
                host={host}
                initial={{
                    appBase: APP,
                    card: {
                        kind: "draft",
                        data: {
                            ...draft,
                            tool: "invite_team_member",
                            kind: "invitation",
                            action: "create",
                            finishIn: "/settings/people?invite=d_1",
                        },
                    },
                }}
            />,
        );
        expect(screen.queryByRole("button")).toBeNull();
        fireEvent.click(screen.getByRole("link", { name: "Open in Saroh" }));
        expect(host.openLink).toHaveBeenCalledWith(
            `${APP}/settings/people?invite=d_1`,
        );
        expect(host.callTool).not.toHaveBeenCalled();
    });
});

describe("connect", () => {
    function frames() {
        const sent: Record<string, unknown>[] = [];
        let listener: ((e: MessageEvent) => void) | null = null;
        const target = {
            postMessage: (m: Record<string, unknown>) => sent.push(m),
        };
        const self = {
            addEventListener: (_: string, l: (e: MessageEvent) => void) => {
                listener = l;
            },
        } as unknown as Pick<Window, "addEventListener">;
        const deliver = (data: unknown, source: unknown = target) =>
            act(() => listener?.({ data, source } as MessageEvent));
        return { sent, target, self, deliver };
    }

    it("shakes hands, then passes results and the theme on", async () => {
        const f = frames();
        const onResult = vi.fn();
        const onTheme = vi.fn();
        connect({ onResult, onTheme }, f.target, f.self);
        expect(f.sent[0]).toMatchObject({ method: "ui/initialize", id: 1 });
        f.deliver({
            jsonrpc: "2.0",
            id: 1,
            result: { hostContext: { theme: "dark" } },
        });
        await waitFor(() =>
            expect(f.sent).toContainEqual({
                jsonrpc: "2.0",
                method: "ui/notifications/initialized",
            }),
        );
        expect(onTheme).toHaveBeenCalledWith("dark");
        f.deliver({
            jsonrpc: "2.0",
            method: "ui/notifications/tool-result",
            params: { _meta: { "saroh/card": table } },
        });
        expect(onResult).toHaveBeenCalledWith({
            _meta: { "saroh/card": table },
        });
    });

    it("ignores messages from any frame but the host", () => {
        const f = frames();
        const onResult = vi.fn();
        connect({ onResult, onTheme: vi.fn() }, f.target, f.self);
        f.deliver(
            {
                jsonrpc: "2.0",
                method: "ui/notifications/tool-result",
                params: {},
            },
            {},
        );
        expect(onResult).not.toHaveBeenCalled();
    });

    it("calls a tool through the host and answers with its result", async () => {
        const f = frames();
        const host = connect(
            { onResult: vi.fn(), onTheme: vi.fn() },
            f.target,
            f.self,
        );
        const called = host.callTool("confirm_change", { draft_id: "d_1" });
        const req = f.sent.find((m) => m.method === "tools/call") as {
            id: number;
            params: unknown;
        };
        expect(req.params).toEqual({
            name: "confirm_change",
            arguments: { draft_id: "d_1" },
        });
        f.deliver({ jsonrpc: "2.0", id: req.id, result: { content: [] } });
        await expect(called).resolves.toEqual({ content: [] });
    });
});
