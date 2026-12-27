"use client";

import { cn } from "@saroh/ui/lib/utils";
import { MessageCircle, Send, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { chatMessages, sendChat, startChat } from "@/app/[domain]/chat-actions";
import type { ChatConfig, ChatMessage } from "@/lib/site-chat";
import {
    CHAT_POLL_MS,
    CHAT_TEXT_MAX,
    isChatConfig,
    mergeMessages,
} from "@/lib/site-chat";

const FIELD =
    "w-full rounded-[var(--site-radius)] border border-site-border bg-site-bg px-3 py-2 text-[15px] text-site-fg placeholder:text-site-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent";

/**
 * The chat button on a merchant's live site (WA13, DEC-306 U12), in the
 * site's own colours (`--site-*`), never Saroh's. It asks the API whether
 * the chat is on and draws nothing when it isn't. Open, it shows the
 * greeting, then the chat; it asks for replies every few seconds while
 * open and the tab is in front. Messages are text, drawn as text.
 *
 * The token stays on the server (`chat-actions.ts`); the browser only
 * reads the button's words, straight from the API without credentials.
 * Escape closes the panel and gives focus back to the button. A panel
 * beside the page, not a modal: the page stays usable, focus isn't trapped.
 */
export function SiteChat(props: { siteId: string; apiUrl: string }) {
    const { siteId, apiUrl } = props;
    const [config, setConfig] = useState<ChatConfig | null>(null);
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [held, setHeld] = useState(false);
    const [draft, setDraft] = useState("");
    const [name, setName] = useState("");
    const [contact, setContact] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const button = useRef<HTMLButtonElement>(null);
    const box = useRef<HTMLTextAreaElement>(null);
    const end = useRef<HTMLLIElement>(null);
    const id = useId();
    const lastId = messages.at(-1)?.id;

    useEffect(() => {
        const ctl = new AbortController();
        fetch(`${apiUrl}/public/sites/${encodeURIComponent(siteId)}/chat`, {
            credentials: "omit",
            signal: ctl.signal,
        })
            .then((res) => (res.ok ? res.json() : null))
            .then((body: unknown) => {
                if (isChatConfig(body)) setConfig(body);
            })
            // No chat: nothing is drawn, and nothing is the visitor's problem.
            .catch(() => undefined);
        return () => ctl.abort();
    }, [apiUrl, siteId]);

    const read = useCallback(async () => {
        const res = await chatMessages(lastId);
        if (!res.ok) {
            if (res.reason === "gone") {
                setHeld(false);
                setMessages([]);
            }
            return;
        }
        if (res.held === false) return;
        setHeld(true);
        setMessages((m) => mergeMessages(m, res.data));
    }, [lastId]);

    useEffect(() => {
        if (!open) return;
        const t = setInterval(() => {
            if (document.visibilityState === "visible") void read();
        }, CHAT_POLL_MS);
        return () => clearInterval(t);
    }, [open, read]);

    useEffect(() => {
        if (open) box.current?.focus();
    }, [open]);

    useEffect(() => {
        end.current?.scrollIntoView({ block: "nearest" });
    }, [lastId]);

    if (!config) return null;

    const close = () => {
        setOpen(false);
        button.current?.focus();
    };

    const send = async () => {
        const body = draft.trim();
        if (!body || busy) return;
        setBusy(true);
        setError(null);
        const res = held
            ? await sendChat(body)
            : await startChat({ body, name, contact });
        setBusy(false);
        if (!res.ok) {
            if (res.reason === "gone") {
                setHeld(false);
                setMessages([]);
            }
            setError(res.message);
            return;
        }
        setHeld(true);
        setDraft("");
        setMessages((m) => mergeMessages(m, res.data));
    };

    const asks = !held && (config.askName || config.askContact);

    return (
        <div className="fixed bottom-20 right-4 z-40 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
            {open ? (
                <section
                    id={id}
                    aria-label={`Chat with ${config.business}`}
                    onKeyDown={(e) => {
                        if (e.key === "Escape") close();
                    }}
                    className="flex max-h-[min(36rem,calc(100dvh-8rem))] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[var(--site-radius)] border border-site-border bg-site-surface text-site-body shadow-lg sm:w-96"
                >
                    <header className="flex items-center gap-2 border-b border-site-border px-4 py-3">
                        <p className="min-w-0 flex-1 truncate font-site-heading font-semibold text-site-fg">
                            {config.business}
                        </p>
                        <button
                            type="button"
                            aria-label="Close the chat"
                            onClick={close}
                            className="flex size-11 items-center justify-center rounded-full text-site-muted hover:text-site-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent"
                        >
                            <X aria-hidden className="size-5" />
                        </button>
                    </header>
                    <ol
                        aria-live="polite"
                        className="m-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto p-4"
                    >
                        <li className="max-w-[85%] self-start whitespace-pre-wrap break-words rounded-[var(--site-radius)] bg-site-bg px-3 py-2 text-[15px]">
                            {config.greeting}
                        </li>
                        {messages.map((m) => (
                            <li
                                key={m.id}
                                className={cn(
                                    "max-w-[85%] whitespace-pre-wrap break-words rounded-[var(--site-radius)] px-3 py-2 text-[15px]",
                                    m.from === "visitor"
                                        ? "self-end bg-site-accent text-site-accent-fg"
                                        : "self-start bg-site-bg",
                                )}
                            >
                                <span className="sr-only">
                                    {m.from === "visitor"
                                        ? "You: "
                                        : `${config.business}: `}
                                </span>
                                {m.body}
                            </li>
                        ))}
                        <li ref={end} aria-hidden />
                    </ol>
                    <form
                        className="flex flex-col gap-2 border-t border-site-border p-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void send();
                        }}
                    >
                        {asks ? (
                            <div className="flex flex-col gap-2">
                                {config.askName ? (
                                    <input
                                        aria-label="Your name"
                                        placeholder="Your name"
                                        autoComplete="name"
                                        maxLength={80}
                                        value={name}
                                        onChange={(e) =>
                                            setName(e.target.value)
                                        }
                                        className={FIELD}
                                    />
                                ) : null}
                                {config.askContact ? (
                                    <input
                                        aria-label="Your email or phone"
                                        placeholder="Email or phone, so we can reply"
                                        maxLength={120}
                                        value={contact}
                                        onChange={(e) =>
                                            setContact(e.target.value)
                                        }
                                        className={FIELD}
                                    />
                                ) : null}
                            </div>
                        ) : null}
                        {error ? (
                            <p role="alert" className="text-sm text-site-fg">
                                {error}
                            </p>
                        ) : null}
                        <div className="flex items-end gap-2">
                            <textarea
                                ref={box}
                                aria-label="Your message"
                                placeholder="Write a message"
                                rows={2}
                                maxLength={CHAT_TEXT_MAX}
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        void send();
                                    }
                                }}
                                className={cn(FIELD, "resize-none")}
                            />
                            <button
                                type="submit"
                                aria-label="Send"
                                disabled={busy || !draft.trim()}
                                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-site-accent text-site-accent-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-surface disabled:opacity-55"
                            >
                                <Send aria-hidden className="size-5" />
                            </button>
                        </div>
                        {config.whatsapp ? (
                            <a
                                href={config.whatsapp}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-site-muted underline underline-offset-2 hover:text-site-fg"
                            >
                                Prefer WhatsApp? Chat there
                            </a>
                        ) : null}
                    </form>
                </section>
            ) : null}
            <button
                ref={button}
                type="button"
                aria-label={
                    open ? "Close the chat" : `Chat with ${config.business}`
                }
                aria-expanded={open}
                aria-controls={open ? id : undefined}
                onClick={() => {
                    if (open) return close();
                    setOpen(true);
                    // The chat this browser holds, at once; then every few seconds.
                    void read();
                }}
                className="flex size-14 items-center justify-center rounded-full bg-site-accent text-site-accent-fg shadow-lg transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-accent focus-visible:ring-offset-2 focus-visible:ring-offset-site-bg active:scale-95 motion-reduce:transition-none"
            >
                {open ? (
                    <X aria-hidden className="size-6" />
                ) : (
                    <MessageCircle aria-hidden className="size-6" />
                )}
            </button>
        </div>
    );
}
