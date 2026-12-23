import type { SectionType } from "@saroh/block-contract";
import { BLOCK_META, blockHeading } from "@saroh/block-contract";

import type { DraftSpec, ReadContext, TargetState } from "./draft-targets";

/**
 * The website writes an AI app drafts (DEC-308, amended 20 Dec): a page,
 * its sections, the menu, footer and style, or a restore of the draft,
 * shown on the confirm card as the draft is now and as it would be, and
 * written to the website's draft only on Confirm. Each is rehearsed in a
 * rolled-back transaction, as Ask AI's own section edit is. Not Ask AI's
 * draft tools: Ask AI keeps its own list (`ASK_AI_DRAFT_TOOLS`).
 */

type Text = { text: string } | null | undefined;
const textOf = (v: unknown) => (v as Text)?.text ?? "";

const heading = (type: string) =>
    type in BLOCK_META ? blockHeading(type as SectionType) : type;

/** Every word and value a section's content holds, in order: what changes when it does. */
export function contentText(content: unknown): string {
    const out: string[] = [];
    const walk = (v: unknown) => {
        if (typeof v === "string") {
            if (v.trim()) out.push(v.trim());
        } else if (typeof v === "number" || typeof v === "boolean") {
            out.push(String(v));
        } else if (Array.isArray(v)) {
            v.forEach(walk);
        } else if (v && typeof v === "object") {
            Object.values(v).forEach(walk);
        }
    };
    walk(content);
    return out.join(" · ");
}

interface SiteRead {
    name: Text;
    pages: {
        page_id: string;
        title: Text;
        path: string;
        hidden: boolean;
        in_menu: boolean;
    }[];
    navigation: { page_id: string; label: Text }[];
    footer: Text;
    style: Record<string, unknown> | null;
}

const site = (r: ReadContext, siteId: string) =>
    r.read("get_site", { site_id: siteId }) as Promise<SiteRead | null>;

/** A website's draft as its card shows it: pages, menu, footer and style. */
export async function readSite(
    r: ReadContext,
    id: string,
): Promise<TargetState | null> {
    const siteId = id.slice("site:".length);
    const s = await site(r, siteId);
    if (!s) return null;
    const titles = new Map(s.pages.map((p) => [p.page_id, textOf(p.title)]));
    const fields: Record<string, unknown> = {
        pages: s.pages.map(
            (p) =>
                `${textOf(p.title)} (${p.path})${p.hidden ? ", hidden" : ""}`,
        ),
        menu: s.navigation.map(
            (n) => textOf(n.label) || (titles.get(n.page_id) ?? n.page_id),
        ),
        footer: textOf(s.footer) || null,
    };
    const labels: Record<string, string> = {
        pages: "Pages",
        menu: "Menu",
        footer: "Footer",
    };
    for (const [key, value] of Object.entries(s.style ?? {})) {
        fields[`style.${key}`] = value ?? null;
        labels[`style.${key}`] = `Look: ${key}`;
    }
    return { name: textOf(s.name), updatedAt: null, fields, labels };
}

interface PageRead {
    title: Text;
    path: string;
    sections: {
        section_key: string;
        type: string;
        hidden: boolean;
        content: Text;
    }[];
}

/**
 * A page's draft as its card shows it: its details, its sections in
 * order, and each section's words by place on the page (a new section's
 * key is minted on every save, so a place is what stays the same).
 */
export async function readPage(
    r: ReadContext,
    id: string,
): Promise<TargetState | null> {
    const [, siteId = "", pageId = ""] = id.split(":");
    const [s, page] = await Promise.all([
        site(r, siteId),
        r.read("get_page", {
            site_id: siteId,
            page_id: pageId,
        }) as Promise<PageRead | null>,
    ]);
    const meta = s?.pages.find((p) => p.page_id === pageId);
    if (!s || !page || !meta) return null;
    const fields: Record<string, unknown> = {
        title: textOf(page.title),
        path: page.path,
        hidden: meta.hidden,
        in_menu: meta.in_menu,
        sections: page.sections.map(
            (x) => `${heading(x.type)}${x.hidden ? " (hidden)" : ""}`,
        ),
    };
    const labels: Record<string, string> = {
        title: "Title",
        path: "Address",
        hidden: "Hidden",
        in_menu: "In the menu",
        sections: "Sections",
    };
    for (const [i, x] of page.sections.entries()) {
        // A section cut for size is read on its own.
        const json =
            x.content?.text ??
            textOf(
                (
                    (await r.read("get_page", {
                        site_id: siteId,
                        page_id: pageId,
                        section_key: x.section_key,
                    })) as PageRead | null
                )?.sections[0]?.content,
            );
        const words = json ? contentText(JSON.parse(json)) : "";
        fields[`section.${i + 1}`] =
            `${heading(x.type)}${x.hidden ? " (hidden)" : ""}: ${words}`;
        labels[`section.${i + 1}`] = `Section ${i + 1}`;
    }
    return {
        name: `${textOf(s.name)} · ${textOf(page.title)}`,
        updatedAt: null,
        fields,
        labels,
    };
}

const onSite = (input: Record<string, unknown>) =>
    `site:${String(input.site_id)}`;
const onPage = (input: Record<string, unknown>) =>
    `page:${String(input.site_id)}:${String(input.page_id)}`;

const WEBSITE = {
    kind: "website",
    note: "Applies to your website's draft. Visitors see it when you publish.",
    doneWords: "Saved · goes live when you publish",
} as const;

/** The tool's own list of what it changed, for a change the card can't show field by field. */
const saidChanges = (data: Record<string, unknown>) =>
    Array.isArray(data.changed) ? data.changed : null;

export const SITE_DRAFT_SPECS: Readonly<Record<string, DraftSpec>> = {
    add_page: { ...WEBSITE, targetOf: onSite, read: readSite },
    delete_page: { ...WEBSITE, targetOf: onSite, read: readSite },
    update_page: { ...WEBSITE, targetOf: onPage, read: readPage },
    edit_page: { ...WEBSITE, targetOf: onPage, read: readPage },
    remove_section: { ...WEBSITE, targetOf: onPage, read: readPage },
    // A footer's layout isn't on the card's rows: the tool's list says it.
    update_site_settings: {
        ...WEBSITE,
        targetOf: onSite,
        read: readSite,
        changesOf: saidChanges,
    },
    // Puts back pages' words too, which the site's rows don't show.
    restore_site_draft: {
        ...WEBSITE,
        targetOf: onSite,
        read: readSite,
        changesOf: saidChanges,
    },
};
