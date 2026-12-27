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
    reminder: "reminders",
    invitation: "invitation",
    membership: "membership",
    time_off: "time off",
    website: "website",
};

/**
 * The board actions (DEC-308): each tool's own words, Confirm's label from
 * its card ("Send 3 reminders", "Mark came").
 */
const ACTION_WORDS: Partial<
    Record<
        string,
        (card: AiDraftData) => {
            tag: string;
            confirm: string;
            not: string;
            open: string;
            done: string;
        }
    >
> = {
    send_payment_reminders: (card) => {
        const n = card.fields.filter((f) => !f.skipped).length;
        return {
            tag:
                n === 1
                    ? "Remind about 1 unpaid bill"
                    : `Remind about ${n} unpaid bills`,
            confirm: n === 1 ? "Send 1 reminder" : `Send ${n} reminders`,
            not: "Not sent",
            open: "Open unpaid bills",
            done: "Sent",
        };
    },
    cancel_booking: () => ({
        tag: "Cancel booking",
        confirm: "Cancel booking",
        not: "Not cancelled",
        open: "Open booking",
        done: "Cancelled",
    }),
    mark_attendance: (card) => {
        const to = card.fields.find((f) => f.field === "outcome")?.new;
        return {
            tag: "Mark attendance",
            confirm: to === "No-show" ? "Mark no-show" : "Mark came",
            not: "Not marked",
            open: "Open booking",
            done: "Marked",
        };
    },
    make_pay_link: () => ({
        tag: "Pay link",
        confirm: "Make pay link",
        not: "Not made",
        open: "Open booking",
        done: "Pay link ready",
    }),
    add_time_off: () => ({
        tag: "Time off",
        confirm: "Add time off",
        not: "Not added",
        open: "Open availability",
        done: "Added",
    }),
    invite_team_member: () => ({
        tag: "Invite to the team",
        confirm: "Send invite",
        not: "Not sent",
        open: "Open people",
        done: "Invited",
    }),
    add_to_membership_plan: () => ({
        tag: "Add to a plan",
        confirm: "Add to plan",
        not: "Not added",
        open: "Open membership",
        done: "Added",
    }),
};

function moves(card: AiDraftData): boolean {
    return (
        card.kind === "booking" && card.fields.some((f) => f.field === "when")
    );
}

/**
 * A change to words the business already has (a section's, a post's): drawn
 * as Now and New with Check this, and applied to a draft.
 */
export function isWordsEdit(card: AiDraftData): boolean {
    return (
        card.kind === "section" ||
        (card.kind === "blog_post" && card.action === "edit")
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
    const action = ACTION_WORDS[card.tool];
    if (action) {
        const w = action(card);
        return {
            noun,
            tag: w.tag,
            confirm: w.confirm,
            state: card.status === "refused" ? w.not : `${w.not} yet`,
            cancelled: w.not,
            open: w.open,
            editor: null,
            handedOff: null,
            done: w.done,
        };
    }
    // A change to a post (DEC-322): Now and New, Apply to its draft.
    if (card.kind === "blog_post" && card.action === "edit") {
        return {
            noun,
            tag: "Change blog post",
            confirm: "Apply",
            state:
                card.status === "refused" ? "Not applied" : "Not applied yet",
            cancelled: "Not applied",
            open: "Open in the editor",
            editor: null,
            handedOff: null,
            done: "Saved to the post's draft",
        };
    }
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
    // A website change from an AI app (amended 20 Dec): Apply to the draft.
    if (card.kind === "website") {
        const create = card.action === "create";
        return {
            noun,
            tag: create ? "New website" : "Website change",
            confirm: create ? "Make website" : "Apply",
            state:
                card.status === "refused" ? "Not applied" : "Not applied yet",
            cancelled: "Not applied",
            open: "Open in the editor",
            editor: null,
            handedOff: null,
            done: create
                ? "Started · ready in a minute"
                : "Saved · goes live when you publish",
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

/** What Confirm or Undo answered, as the cards read it. */
interface DraftAnswer {
    outcome: string;
    words: string;
    canUndo: boolean;
}

/** Saved, and still so: an Undo that was refused changed nothing. */
export function isConfirmed(
    card: AiDraftData,
    result?: DraftAnswer | null,
): boolean {
    return (
        result?.outcome === "done" ||
        result?.outcome === "added" ||
        card.status === "confirmed"
    );
}

/** Whether to offer Undo on a confirmed card: the API's answer, that day only. */
export function offersUndo(
    card: AiDraftData,
    result: DraftAnswer | null | undefined,
    now: Date,
): boolean {
    return result
        ? result.canUndo
        : !!card.canUndo && now.getTime() < Date.parse(card.expiresAt);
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
        case "reminder":
            return "/billing/invoices";
        case "invitation":
            return "/settings/people";
        case "membership":
            return `/billing/subscriptions/${at}`;
        case "time_off":
            return "/bookings/availability";
        case "website": {
            // `site:<siteId>` or `page:<siteId>:<pageId>`: the site editor.
            const [place = "", site = "", page = ""] = id.split(":");
            const at = `/sites/${encodeURIComponent(site)}`;
            return place === "page"
                ? `${at}?page=${encodeURIComponent(page)}`
                : at;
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
                  .replace(/<[^<>]*>/g, " ")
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

const DIFF_CELLS = 1_000_000;

/** One word of a change; `br` when it starts a new line. */
export interface DiffWord {
    word: string;
    changed: boolean;
    br?: true;
}

/** The words, and which of them start a new line. */
function wordsOf(text: string) {
    const words: string[] = [];
    const starts = new Set<number>();
    for (const line of text.split("\n")) {
        const own = line.split(/\s+/).filter(Boolean);
        if (own.length && words.length) starts.add(words.length);
        words.push(...own);
    }
    return { words, starts };
}

/**
 * Now and New word by word (owner, 21 Nov): each side's words, marked
 * where they differ from the other side's. A plain longest common run of
 * words; past {@link DIFF_CELLS} (a whole post rewritten) every word is
 * marked, as comparing them all would hold up the page.
 */
export function wordDiff(
    now: string,
    next: string,
): { now: DiffWord[]; next: DiffWord[] } {
    const { words: a, starts: startsA } = wordsOf(now);
    const { words: b, starts: startsB } = wordsOf(next);
    const marked = (
        list: string[],
        starts: Set<number>,
        keep: Set<number>,
    ): DiffWord[] =>
        list.map((word, i) => ({
            word,
            changed: !keep.has(i),
            ...(starts.has(i) ? { br: true as const } : {}),
        }));
    const keepA = new Set<number>();
    const keepB = new Set<number>();
    const result = () => ({
        now: marked(a, startsA, keepA),
        next: marked(b, startsB, keepB),
    });
    if (a.length * b.length > DIFF_CELLS) return result();
    const lcs = a.map(() => b.map(() => 0));
    for (let i = a.length - 1; i >= 0; i--) {
        for (let j = b.length - 1; j >= 0; j--) {
            lcs[i][j] =
                a[i] === b[j]
                    ? 1 + (lcs[i + 1]?.[j + 1] ?? 0)
                    : Math.max(lcs[i + 1]?.[j] ?? 0, lcs[i]?.[j + 1] ?? 0);
        }
    }
    for (let i = 0, j = 0; i < a.length && j < b.length;) {
        if (a[i] === b[j]) {
            keepA.add(i++);
            keepB.add(j++);
        } else if ((lcs[i + 1]?.[j] ?? 0) >= (lcs[i]?.[j + 1] ?? 0)) i++;
        else j++;
    }
    return result();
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
