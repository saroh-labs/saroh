import type { OnModuleInit } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import {
    draftBlogPostTool,
    editPostTool,
    getPostTool,
    listPostsTool,
} from "@saroh/api-contract";
import { prisma } from "@saroh/database";

import { appBaseOf } from "../../../common/app-url";
import { IdempotencyService } from "../../../common/idempotency/idempotency.service";
import { PostsService } from "../../content/posts.service";
import { once } from "../../public-api/v1-support";
import { sanitizeRichHtml } from "../../sites/sanitize";
import { slugify } from "../../stores/slug";
import type { McpCall } from "../activity.service";
import type { McpTool } from "../tool-registry";
import {
    defineTool,
    McpToolRegistry,
    READ_ONLY,
    ToolError,
} from "../tool-registry";
import { quoteUntrusted, untrusted } from "../untrusted";
import { CREATE } from "./catalogue.tools";
import {
    applyPostChanges,
    isBlank,
    markdownToHtml,
    postBlocks,
    PostChangeError,
} from "./post-blocks";
import { siteIdOf } from "./site.tools";
import { viaV1 } from "./v1-bridge";

/** The post editor in the app, where the person reads it and publishes it. */
export async function postEditorUrl(
    organizationId: string,
    siteId: string,
    postId: string,
): Promise<string> {
    return `${await appBaseOf(organizationId)}/sites/${encodeURIComponent(siteId)}/posts/${encodeURIComponent(postId)}`;
}

/** The title's address, or the first free `-2`, `-3`… on this site. */
async function freeSlug(siteId: string, title: string): Promise<string> {
    const base = slugify(title).slice(0, 180) || "post";
    const taken = new Set(
        (
            await prisma.post.findMany({
                where: { siteId, slug: { startsWith: base } },
                select: { slug: true },
            })
        ).map((p) => p.slug),
    );
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    return slug;
}

/** How many posts one list gives, newest change first. */
const POSTS_LISTED = 50;
/** How much of a post's text one read gives; the rest is read on. */
const POST_TEXT_BUDGET = 40_000;

/** A post of this business's website, or the tool's own "no such post". */
async function postOf(orgId: string, siteId: string, postId: string) {
    const post = await prisma.post.findFirst({
        where: {
            id: postId,
            siteId,
            site: { organizationId: orgId, deletedAt: null },
        },
        select: {
            title: true,
            slug: true,
            excerpt: true,
            content: true,
            categoryId: true,
            featured: true,
            image: true,
            currentPublicationId: true,
        },
    });
    if (post) return post;
    throw new ToolError(
        `There is no post ${postId} on this website.`,
        "Take post_id and site_id from list_posts.",
    );
}

/** The body with an edit's changes, a refusal said as the tool's own. */
function changedBody(...args: Parameters<typeof applyPostChanges>): string {
    try {
        return applyPostChanges(...args);
    } catch (error) {
        if (!(error instanceof PostChangeError)) throw error;
        throw new ToolError(error.message, error.next);
    }
}

export function blogTools(d: {
    posts: PostsService;
    idempotency: IdempotencyService;
}): McpTool[] {
    return [
        defineTool({
            name: "draft_blog_post",
            title: "Write a blog post draft",
            description:
                'Use this when the person wants a blog post for their website: it saves a DRAFT post (title and body in simple Markdown) that they read and publish from the editor. It never publishes. Example: title "Our new eco packing range", a body of 200 to 400 words. Not for website pages or sections (edit_page), nor social posts.',
            contract: draftBlogPostTool,
            capability: "section:write",
            module: "WEBSITE",
            hints: CREATE,
            async run(input, call: McpCall) {
                const { ctx } = call;
                const siteId = await siteIdOf(ctx, input.site_id);
                const site = await prisma.site.findFirst({
                    where: {
                        id: siteId,
                        organizationId: ctx.organizationId,
                        deletedAt: null,
                    },
                    select: { name: true },
                });
                if (!site) {
                    throw new ToolError(
                        `There is no website ${siteId} in this business.`,
                        "Leave site_id out, or take it from get_site.",
                    );
                }
                const made = await once(
                    d.idempotency,
                    viaV1(call, "draft_blog_post", input.request_id),
                    ctx,
                    input,
                    async () =>
                        d.posts.create(ctx, siteId, {
                            title: input.title,
                            slug: await freeSlug(siteId, input.title),
                            excerpt: input.excerpt,
                            content: sanitizeRichHtml(
                                markdownToHtml(input.body),
                            ),
                            // Never PUBLISHED here: the person publishes from the editor.
                            status: "DRAFT",
                        }),
                );
                const editor_url = await postEditorUrl(
                    ctx.organizationId,
                    siteId,
                    made.id,
                );
                return {
                    text: [
                        `Saved a draft blog post (post_id ${made.id}) on the website ${quoteUntrusted("name", site.name)}. It is not published: the person reads it and publishes it from the editor.`,
                        `Open in the Saroh editor: ${editor_url}`,
                    ].join("\n"),
                    data: {
                        post_id: made.id,
                        site_id: siteId,
                        title: input.title,
                        status: "draft" as const,
                        editor_url,
                    },
                    activity: {
                        target: `post:${made.id}`,
                        summary: "Saved a draft blog post.",
                    },
                };
            },
        }),
        defineTool({
            name: "list_posts",
            title: "List blog posts",
            description:
                'Use this when you need to find a blog post on the business\'s website by its title, or to see the posts there are, newest change first. Then read one with get_post. Not for website pages: use get_site. Example: search "packing".',
            contract: listPostsTool,
            capability: "site:read",
            module: "WEBSITE",
            hints: READ_ONLY,
            async run({ site_id, search }, { ctx }: McpCall) {
                const siteId = await siteIdOf(ctx, site_id);
                const where = {
                    siteId,
                    site: {
                        organizationId: ctx.organizationId,
                        deletedAt: null,
                    },
                    ...(search
                        ? {
                              title: {
                                  contains: search,
                                  mode: "insensitive" as const,
                              },
                          }
                        : {}),
                };
                const [total, posts] = await Promise.all([
                    prisma.post.count({ where }),
                    prisma.post.findMany({
                        where,
                        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
                        take: POSTS_LISTED,
                        select: {
                            id: true,
                            title: true,
                            updatedAt: true,
                            currentPublicationId: true,
                        },
                    }),
                ]);
                return {
                    text: [
                        `${total} blog post${total === 1 ? "" : "s"}${search ? " with those words in the title" : ""} (site_id ${siteId})${total > posts.length ? `, the ${posts.length} changed last` : ""}:`,
                        ...posts.map(
                            (p) =>
                                `- post_id ${p.id} (${p.currentPublicationId ? "live" : "not live"}): ${quoteUntrusted("title", p.title)}`,
                        ),
                    ].join("\n"),
                    data: {
                        site_id: siteId,
                        posts: posts.map((p) => ({
                            post_id: p.id,
                            title: untrusted(p.title),
                            live: p.currentPublicationId !== null,
                            updated_at: p.updatedAt.toISOString(),
                        })),
                        total,
                    },
                };
            },
        }),
        defineTool({
            name: "get_post",
            title: "Read a blog post",
            description:
                "Use this when you need to read a blog post's title, short description and body, before suggesting changes or calling edit_post. The body comes in parts, top to bottom, each with a block_id. Not for website pages: use get_page. Example: get_post with site_id and post_id from list_posts.",
            contract: getPostTool,
            capability: "site:read",
            module: "WEBSITE",
            hints: READ_ONLY,
            async run({ site_id, post_id, after_block }, { ctx }: McpCall) {
                const post = await postOf(ctx.organizationId, site_id, post_id);
                const all = postBlocks(post.content);
                const from = after_block
                    ? all.findIndex((b) => b.id === after_block) + 1
                    : 0;
                if (after_block && from === 0) {
                    throw new ToolError(
                        `There is no part ${after_block} in this post now.`,
                        "Call get_post without after_block.",
                    );
                }
                let spent = 0;
                const rest = all.slice(from).filter((b) => !isBlank(b));
                const shown = rest.filter((b, i) => {
                    spent += b.text.length;
                    return i === 0 || spent <= POST_TEXT_BUDGET;
                });
                const cut = shown.length < rest.length;
                const live = post.currentPublicationId !== null;
                return {
                    text: [
                        `Blog post ${quoteUntrusted("title", post.title)} (post_id ${post_id}, ${live ? "live" : "not live"}), its draft as saved now, which may differ from the live post.`,
                        post.excerpt
                            ? quoteUntrusted("short description", post.excerpt)
                            : "It has no short description.",
                        shown.length
                            ? "Its body, top to bottom:"
                            : "Its body is empty.",
                        ...shown.map(
                            (b) =>
                                `- block_id ${b.id}${b.locked ? ` (${b.locked}: can't be rewritten here)` : ""}: ${quoteUntrusted("text", b.text)}`,
                        ),
                        ...(cut
                            ? [
                                  `Cut for size: call get_post with after_block ${shown[shown.length - 1].id} for the rest.`,
                              ]
                            : []),
                    ].join("\n"),
                    data: {
                        post_id,
                        site_id,
                        title: untrusted(post.title),
                        excerpt: post.excerpt ? untrusted(post.excerpt) : null,
                        live,
                        blocks: shown.map((b) => ({
                            block_id: b.id,
                            locked: b.locked,
                            text: untrusted(b.text),
                        })),
                        cut_for_size: cut,
                    },
                };
            },
        }),
        defineTool({
            name: "edit_post",
            title: "Change a blog post",
            description:
                "Use this when the person wants an existing blog post changed: its title, its short description, or parts of its body. Read it with get_post first and send only the parts that change; the rest stays as it is. It changes the post's draft and never publishes. Never add a price, offer, time, phone number or claim the person didn't give. For a new post use draft_blog_post; for its cover use place_image. Example: changes with op replace, a block_id and the shorter text.",
            contract: editPostTool,
            capability: "section:write",
            module: "WEBSITE",
            hints: CREATE,
            async run(input, call: McpCall) {
                const { ctx } = call;
                const { site_id, post_id, restore } = input;
                // Ask AI's Undo; a key or an AI app never sets it.
                if (restore && call.connection.kind !== "app") {
                    throw new ToolError(
                        "That option isn't available here.",
                        "Call it again with title, excerpt or changes.",
                    );
                }
                const post = await postOf(ctx.organizationId, site_id, post_id);
                const next = restore ?? {
                    title: input.title ?? post.title,
                    excerpt: input.excerpt ?? post.excerpt,
                    content: input.changes
                        ? changedBody(post.content, input.changes)
                        : post.content,
                };
                // The post's own save: a paused live post is read-only, and
                // the version before is kept in its History.
                await d.posts.update(ctx, site_id, post_id, {
                    title: next.title,
                    slug: post.slug,
                    // Empty clears it.
                    excerpt:
                        next.excerpt === ""
                            ? undefined
                            : (next.excerpt ?? undefined),
                    content: next.content,
                    categoryId: post.categoryId,
                    featured: post.featured,
                    image: post.image ?? undefined,
                    event: "ask_ai",
                });
                const editor_url = await postEditorUrl(
                    ctx.organizationId,
                    site_id,
                    post_id,
                );
                return {
                    text: [
                        `Changed the draft of post ${post_id}. Nothing was published: the person publishes it from the editor.`,
                        `Open in the Saroh editor: ${editor_url}`,
                    ].join("\n"),
                    data: { post_id, site_id, editor_url },
                    activity: {
                        target: `post:${post_id}`,
                        summary: "Changed a blog post's draft.",
                    },
                };
            },
        }),
    ] as McpTool[];
}

/** Registers the blog tools at boot. */
@Injectable()
export class BlogTools implements OnModuleInit {
    constructor(
        private readonly registry: McpToolRegistry,
        private readonly idempotency: IdempotencyService,
    ) {}

    onModuleInit(): void {
        this.registry.register(
            // Stateless (no constructor deps), as `site.tools.ts` keeps its flag reader.
            ...blogTools({
                posts: new PostsService(),
                idempotency: this.idempotency,
            }),
        );
    }
}
