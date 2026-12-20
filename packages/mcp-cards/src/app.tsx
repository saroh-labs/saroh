import type { AiDraftData, AiInfoCardData, AiLink } from "@saroh/ui/ai-cards";
import {
    AiCardFailed,
    AiCardSkeleton,
    AnswerCard,
    DraftConfirmCard,
} from "@saroh/ui/ai-cards";
import * as React from "react";

import type { Host, Theme, ToolResult } from "./bridge";

/** Where a tool result carries its card (`MCP_CARD_META` in the contract). */
export const CARD_META = "saroh/card";
/** The card's Confirm (`MCP_CONFIRM_TOOL`). */
export const CONFIRM_TOOL = "confirm_change";

interface DraftResult {
    outcome: string;
    words: string;
    canUndo: boolean;
    card: AiDraftData;
}

type Card =
    | AiInfoCardData
    | { kind: "draft"; data: AiDraftData }
    | { kind: "result"; data: DraftResult };

export interface Payload {
    card: Card;
    appBase: string;
    /** Saroh's media origins: the only ones a picture is drawn from. */
    imageOrigins?: readonly string[];
}

/** A result's card, or null: only Saroh's own shape, from `_meta`. */
export function payloadOf(
    result: ToolResult | null | undefined,
): Payload | null {
    const p = result?._meta?.[CARD_META] as Partial<Payload> | undefined;
    if (!p || typeof p !== "object") return null;
    const card = p.card as { kind?: unknown; data?: unknown } | undefined;
    if (
        !card ||
        typeof card.kind !== "string" ||
        !card.data ||
        typeof card.data !== "object" ||
        typeof p.appBase !== "string" ||
        !/^https:\/\/[^/]+$/.test(p.appBase)
    ) {
        return null;
    }
    return p as Payload;
}

/**
 * A picture's URL when it is https on one of Saroh's media origins (the
 * ones the bundle's CSP lists); anything else isn't drawn.
 */
export function imageUrl(
    origins: readonly string[] | undefined,
    url: string,
): string | null {
    try {
        const u = new URL(url);
        return u.protocol === "https:" && (origins ?? []).includes(u.origin)
            ? u.href
            : null;
    } catch {
        return null;
    }
}

/** An app route on Saroh's own origin; anything else isn't a link. */
export function appUrl(appBase: string, href: string): string | null {
    if (!/^\/(?![/\\])/.test(href)) return null;
    return `${appBase}${href}`;
}

export function CardsApp({
    host,
    initial = null,
    theme = "light",
}: {
    host: Host;
    initial?: Payload | null;
    theme?: Theme;
}) {
    const [payload, setPayload] = React.useState<Payload | null>(initial);
    const [busy, setBusy] = React.useState(false);
    const [failed, setFailed] = React.useState<string | null>(null);

    React.useEffect(() => {
        document.documentElement.classList.toggle("dark", theme === "dark");
    }, [theme]);

    if (!payload) {
        return <AiCardSkeleton title="Saroh" />;
    }
    const { appBase, card } = payload;

    const Link: AiLink = ({ href, className, children }) => {
        const url = appUrl(appBase, href);
        if (!url) return <span className={className}>{children}</span>;
        return (
            <a
                href={url}
                className={className}
                target="_blank"
                rel="noreferrer noopener"
                onClick={(e) => {
                    e.preventDefault();
                    host.openLink(url).catch(() => window.open(url, "_blank"));
                }}
            >
                {children}
            </a>
        );
    };

    const confirm = (draft: AiDraftData, fields: Record<string, string>) => {
        setBusy(true);
        setFailed(null);
        host.callTool(CONFIRM_TOOL, {
            draft_id: draft.draftId,
            ...(Object.keys(fields).length ? { fields } : {}),
        })
            .then((result) => {
                const next = payloadOf(result);
                if (next) setPayload(next);
                else
                    setFailed(
                        "Saroh couldn't confirm this just now. Nothing was saved.",
                    );
            })
            .catch(() =>
                setFailed(
                    "Saroh couldn't confirm this just now. Nothing was saved.",
                ),
            )
            .finally(() => setBusy(false));
    };

    if (card.kind === "draft" || card.kind === "result") {
        const draft = card.kind === "draft" ? card.data : card.data.card;
        const result = card.kind === "result" ? card.data : null;
        return (
            <div className="flex flex-col gap-2">
                <DraftConfirmCard
                    card={draft}
                    busy={busy}
                    result={result}
                    link={Link}
                    onConfirm={(fields) => confirm(draft, fields)}
                />
                {failed ? (
                    <AiCardFailed title="Not confirmed">{failed}</AiCardFailed>
                ) : null}
            </div>
        );
    }
    return (
        <AnswerCard
            card={card}
            link={Link}
            imageSrc={(url) =>
                url ? imageUrl(payload.imageOrigins, url) : null
            }
            onBook={(_serviceId, startsAt) => {
                const slots = card.kind === "slots" ? card.data : null;
                const day = slots?.days.find((d) => d.startsAt === startsAt);
                return host.say(
                    `Book ${slots?.serviceName ?? "it"} at ${day ? `${day.label}, ${day.range.split(" to ")[0]}` : startsAt}`,
                );
            }}
        />
    );
}
