import type { AiDraftData } from "./types";

/**
 * The words a draft card uses (moved from the app's Ask AI, 20 Dec, so the
 * MCP Apps cards say the same): its tag, Confirm's label, its state, and
 * how a value is drawn as text. No markup ever comes from a value.
 */

const NOUN: Record<AiDraftData["kind"], string> = {
    product: "product",
    service: "service",
    hours: "opening hours",
    booking: "booking",
    order: "order",
    customer: "customer",
    blog_post: "blog post",
    section: "section",
    image: "photo",
};

function moves(card: AiDraftData): boolean {
    return (
        card.kind === "booking" && card.fields.some((f) => f.field === "when")
    );
}

export interface DraftWords {
    noun: string;
    tag: string;
    confirm: string;
    state: string;
    cancelled: string;
    open: string;
    editor: string | null;
    handedOff: string | null;
    done: string;
}

export function draftWords(card: AiDraftData): DraftWords {
    const noun = NOUN[card.kind];
    // A blog post is only ever saved as a draft (owner, 14 Nov).
    if (card.kind === "blog_post") {
        return {
            noun,
            tag: "Draft blog post",
            confirm: "Save as draft",
            state: card.status === "refused" ? "Not saved" : "Not saved yet",
            cancelled: "Not saved",
            open: "Open blog post",
            // Open in editor (owner, 14 Nov): unsaved, or once saved.
            editor: "Open in editor",
            handedOff: "Opened in the editor",
            done: "Added",
        };
    }
    // A section's words (owner, 21 Nov): Now and New, Apply to the draft.
    if (card.kind === "section") {
        return {
            noun,
            tag: "New words",
            confirm: "Apply",
            state:
                card.status === "refused" ? "Not applied" : "Not applied yet",
            cancelled: "Not applied",
            open: "Open in the editor",
            editor: null,
            handedOff: null,
            done: "Saved · goes live when you publish",
        };
    }
    // A photo placed (owner, 22 Nov): Now and New with thumbnails, Apply.
    if (card.kind === "image") {
        return {
            noun,
            tag: "New photo",
            confirm: "Apply",
            state:
                card.status === "refused" ? "Not applied" : "Not applied yet",
            cancelled: "Not applied",
            open: "Open it",
            editor: null,
            handedOff: null,
            done: card.targetId?.startsWith("product:")
                ? "Saved · shows in your shop"
                : "Saved · goes live when you publish",
        };
    }
    // Several orders to one step (AF 8): "Change 3 orders", "Mark 3 ready".
    if (card.tool === "update_orders_status") {
        const n = card.targetId?.split(",").length ?? 0;
        const step = card.fields.find((f) => f.field === "stage");
        const to = typeof step?.new === "string" ? step.new : "moved on";
        return {
            noun: "orders",
            tag: `Change ${n} orders`,
            confirm: `Mark ${n} ${to.replace(/_/g, " ")}`,
            state:
                card.status === "refused" ? "Not changed" : "Not changed yet",
            cancelled: "Not changed",
            open: "Open orders",
            editor: null,
            handedOff: null,
            done: "Done",
        };
    }
    // A booking from a free time (AF 4): "Book it", then "Booked".
    if (card.tool === "create_booking") {
        return {
            noun,
            tag: "New booking",
            confirm: "Book it",
            state: card.status === "refused" ? "Not booked" : "Not booked yet",
            cancelled: "Not booked",
            open: "Open booking",
            editor: null,
            handedOff: null,
            done: "Booked",
        };
    }
    const create = card.action === "create";
    return {
        noun,
        tag: create ? `New ${noun}` : `Change ${noun}`,
        confirm: create
            ? `Add ${noun}`
            : moves(card)
              ? "Move booking"
              : `Change ${noun}`,
        state:
            card.status === "refused"
                ? create
                    ? "Not added"
                    : "Not changed"
                : create
                  ? "Not added yet"
                  : moves(card)
                    ? "Not moved yet"
                    : "Not changed yet",
        cancelled: create ? "Not added" : "Not changed",
        open: `Open ${noun}`,
        editor: null,
        handedOff: null,
        done: create ? "Added" : "Done",
    };
}

/** The app route for a record a card names: built from its typed id only. */
export function recordHref(kind: AiDraftData["kind"], id: string): string {
    const at = encodeURIComponent(id);
    switch (kind) {
        case "product":
            return `/commerce/products/${at}`;
        case "service":
        case "hours":
            return `/services/${at}`;
        case "booking":
            return `/bookings/${at}`;
        case "order":
            return `/commerce/orders/${at}`;
        case "customer":
            return `/contacts/${at}`;
        case "section": {
            // `<siteId>:<pageId>:<sectionKey>`: the page in the site editor.
            const [site = "", page = ""] = id.split(":");
            return `/sites/${encodeURIComponent(site)}?page=${encodeURIComponent(page)}`;
        }
        case "blog_post": {
            // `<siteId>:<postId>`: the post editor sits under its website.
            const [site = "", post = ""] = id.split(":");
            return `/sites/${encodeURIComponent(site)}/posts/${encodeURIComponent(post)}`;
        }
        case "image": {
            // `section:<site>:<page>:<key>`, `product:<id>` or `post:<site>:<post>`.
            const [place = "", a = "", b = ""] = id.split(":");
            if (place === "product") return recordHref("product", a);
            if (place === "post") return recordHref("blog_post", `${a}:${b}`);
            return recordHref("section", `${a}:${b}`);
        }
    }
}

/** Fields stored as HTML by the editor. */
const RICH_TEXT = new Set(["description"]);

/** A field's value as text: the card never draws a value as markup. */
export function valueText(value: unknown, field?: string): string {
    if (value === null || value === undefined || value === "") return "";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "number") return String(value);
    if (typeof value === "string") {
        // A rich-text field is stored as HTML: show its words. Any other is
        // shown exactly as written, tags and all (drawn as text, never markup).
        return field && RICH_TEXT.has(field)
            ? value
                  .replace(/<[^>]*>/g, " ")
                  .replace(/\s+/g, " ")
                  .trim()
            : value;
    }
    if (Array.isArray(value)) {
        return value
            .map((v) => valueText(v))
            .filter(Boolean)
            .join(", ");
    }
    if (typeof value === "object") {
        return Object.values(value as Record<string, unknown>)
            .map((v) => valueText(v))
            .filter(Boolean)
            .join(" ");
    }
    return "";
}

/**
 * Now and New word by word (owner, 21 Nov): each side's words, marked
 * where they differ from the other side's. A plain longest common run of
 * words; a section's words are a few dozen at most.
 */
export function wordDiff(
    now: string,
    next: string,
): {
    now: { word: string; changed: boolean }[];
    next: { word: string; changed: boolean }[];
} {
    const a = now.split(/\s+/).filter(Boolean);
    const b = next.split(/\s+/).filter(Boolean);
    const lcs = a.map(() => b.map(() => 0));
    for (let i = a.length - 1; i >= 0; i--) {
        for (let j = b.length - 1; j >= 0; j--) {
            lcs[i][j] =
                a[i] === b[j]
                    ? 1 + (lcs[i + 1]?.[j + 1] ?? 0)
                    : Math.max(lcs[i + 1]?.[j] ?? 0, lcs[i]?.[j + 1] ?? 0);
        }
    }
    const keepA = new Set<number>();
    const keepB = new Set<number>();
    for (let i = 0, j = 0; i < a.length && j < b.length;) {
        if (a[i] === b[j]) {
            keepA.add(i++);
            keepB.add(j++);
        } else if ((lcs[i + 1]?.[j] ?? 0) >= (lcs[i]?.[j + 1] ?? 0)) i++;
        else j++;
    }
    return {
        now: a.map((word, i) => ({ word, changed: !keepA.has(i) })),
        next: b.map((word, j) => ({ word, changed: !keepB.has(j) })),
    };
}

/** A product's letters when it has no cover: "Rye & Sourdough" is "RS". */
export function productInitials(name: string): string {
    return name
        .split(/[\s&]+/)
        .filter((w) => /^[A-Za-zÀ-ÿ]/.test(w))
        .slice(0, 2)
        .map((w) => w.charAt(0).toUpperCase())
        .join("");
}

/** An app route ("/commerce/orders"), never another site. */
export function appHref(href: string | null | undefined): string | null {
    // A backslash or a second slash would leave the app ("/\\evil.com").
    return href && /^\/(?![/\\])[^\s\\]*$/.test(href) ? href : null;
}
