/**
 * The view side of MCP Apps (`io.modelcontextprotocol/ui`, spec
 * 2026-01-26): JSON-RPC 2.0 over `postMessage` with the host (Claude,
 * ChatGPT), which draws this page in a sandboxed frame. Only what the cards
 * use: the handshake, the tool result and the theme, calling a tool,
 * opening a link, a message in the chat, and the page's height.
 *
 * shortcut: hand-written instead of `@modelcontextprotocol/ext-apps`, which
 * isn't installed; swap it in if this grows past these few messages.
 */

export type Theme = "light" | "dark";

/** A tool's answer as the host passes it on (`CallToolResult`). */
export interface ToolResult {
    content?: { type: string; text?: string }[];
    structuredContent?: Record<string, unknown>;
    _meta?: Record<string, unknown>;
    isError?: boolean;
}

export interface HostEvents {
    onResult(result: ToolResult): void;
    onTheme(theme: Theme): void;
}

export interface Host {
    callTool(name: string, args: Record<string, unknown>): Promise<ToolResult>;
    openLink(url: string): Promise<void>;
    /** Says something in the chat as the person, for the model to act on. */
    say(text: string): Promise<void>;
}

interface Message {
    jsonrpc?: "2.0";
    id?: number;
    method?: string;
    params?: Record<string, unknown>;
    result?: unknown;
    error?: { message?: string };
}

const PROTOCOL = "2026-01-26";

const themeOf = (context: unknown): Theme | null => {
    const theme = (context as { theme?: unknown } | null)?.theme;
    return theme === "dark" || theme === "light" ? theme : null;
};

/**
 * Connects to the host frame: handshake, then results and theme changes
 * reach `events`. `target` is the host's window (the parent frame).
 */
export function connect(
    events: HostEvents,
    target: Pick<Window, "postMessage"> = window.parent,
    self: Pick<Window, "addEventListener"> = window,
): Host {
    let next = 1;
    const waiting = new Map<
        number,
        { resolve: (v: unknown) => void; reject: (e: Error) => void }
    >();
    const post = (message: Message) =>
        target.postMessage({ jsonrpc: "2.0", ...message }, "*");
    const request = (method: string, params: Record<string, unknown>) =>
        new Promise<unknown>((resolve, reject) => {
            const id = next++;
            waiting.set(id, { resolve, reject });
            post({ id, method, params });
        });

    self.addEventListener("message", (event: MessageEvent) => {
        // Only the frame that holds this page speaks to it.
        if (event.source !== target) return;
        const m = event.data as Message | null;
        if (!m || typeof m !== "object" || m.jsonrpc !== "2.0") return;
        if (typeof m.id === "number" && !m.method) {
            const w = waiting.get(m.id);
            if (!w) return;
            waiting.delete(m.id);
            if (m.error) w.reject(new Error(m.error.message ?? "Failed"));
            else w.resolve(m.result);
            return;
        }
        if (m.method === "ui/notifications/tool-result" && m.params) {
            events.onResult(m.params);
        } else if (m.method === "ui/notifications/host-context-changed") {
            const theme = themeOf(m.params);
            if (theme) events.onTheme(theme);
        } else if (typeof m.id === "number" && m.method) {
            // A request this page doesn't serve (teardown and the like): answered empty.
            post({ id: m.id, result: {} });
        }
    });

    void request("ui/initialize", {
        protocolVersion: PROTOCOL,
        appInfo: { name: "saroh-cards", version: "1.0.0" },
        appCapabilities: {},
    })
        .then((result) => {
            const theme = themeOf(
                (result as { hostContext?: unknown } | null)?.hostContext,
            );
            if (theme) events.onTheme(theme);
        })
        .catch(() => undefined)
        .finally(() => post({ method: "ui/notifications/initialized" }));

    return {
        callTool: async (name, args) =>
            (await request("tools/call", {
                name,
                arguments: args,
            })) as ToolResult,
        openLink: async (url) => {
            await request("ui/open-link", { url });
        },
        say: async (text) => {
            await request("ui/message", {
                role: "user",
                content: [{ type: "text", text }],
            });
        },
    };
}

/** Tells the host the page's height, so the card is never cut or scrolled. */
export function reportSize(
    target: Pick<Window, "postMessage"> = window.parent,
    element: HTMLElement = document.documentElement,
): void {
    if (typeof ResizeObserver === "undefined") return;
    new ResizeObserver(() => {
        target.postMessage(
            {
                jsonrpc: "2.0",
                method: "ui/notifications/size-changed",
                params: {
                    width: Math.ceil(element.scrollWidth),
                    height: Math.ceil(element.scrollHeight),
                },
            },
            "*",
        );
    }).observe(element);
}
