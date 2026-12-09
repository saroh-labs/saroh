import { describe, expect, it } from "vitest";

import { renderToStaticMarkup } from "react-dom/server";

import {
    PostArticle,
    PostNeighbours,
    postNeighbours,
    readingMinutes,
} from "./post-view";

/** Older and Newer under a post (U8). The list is newest first. */
const POSTS = [
    { slug: "c", title: "Third" },
    { slug: "b", title: "Second" },
    { slug: "a", title: "First" },
];

describe("postNeighbours", () => {
    it("finds the newer and the older post", () => {
        expect(postNeighbours(POSTS, "b")).toEqual({
            newer: POSTS[0],
            older: POSTS[2],
        });
        expect(postNeighbours(POSTS, "c").newer).toBeNull();
        expect(postNeighbours(POSTS, "a").older).toBeNull();
        expect(postNeighbours(POSTS, "gone")).toEqual({
            newer: null,
            older: null,
        });
    });
});

describe("PostNeighbours", () => {
    it("links both ways, 44px, under the posts' prefix", () => {
        const html = renderToStaticMarkup(
            <PostNeighbours
                {...postNeighbours(POSTS, "b")}
                basePath="/journal"
            />,
        );
        expect(html).toContain('href="/journal/c"');
        expect(html).toContain('href="/journal/a"');
        expect(html).toContain("Newer");
        expect(html).toContain("Older");
        expect(html).toContain("min-h-11");
    });

    it("draws nothing for an only post", () => {
        expect(
            renderToStaticMarkup(
                <PostNeighbours newer={null} older={null} basePath="/j" />,
            ),
        ).toBe("");
    });

    it("says there is nothing newer instead of a dead link", () => {
        const html = renderToStaticMarkup(
            <PostNeighbours {...postNeighbours(POSTS, "c")} basePath="/j" />,
        );
        expect(html).toContain("Nothing newer yet");
        expect(html).toContain('href="/j/b"');
        expect(html).not.toContain('href="/j/c"');
    });
});

describe("readingMinutes", () => {
    it("counts the body's words, not its tags, at 200 a minute", () => {
        const words = (n: number) => Array(n).fill("word").join(" ");
        expect(readingMinutes(`<p>${words(1200)}</p>`)).toBe(6);
        expect(
            readingMinutes(`<p>${words(400)}</p><img src="x" alt="a b c">`),
        ).toBe(2);
        expect(readingMinutes("<p></p>")).toBe(1);
    });
});

describe("PostArticle (board FTB-Journal-Post)", () => {
    const post = {
        title: "Spring opening hours",
        slug: "spring-hours",
        excerpt: "What changes in March.",
        content: `<p>${Array(600).fill("word").join(" ")}</p><div data-post-card="service">Cut</div>`,
        image: "https://img.test/cover.jpg",
        imageAlt: "The front desk",
        author: "Asha Verma",
        category: { name: "News", slug: "news" },
        publishedAt: "2026-11-28T00:00:00.000Z",
    };

    it("draws the way back, the byline with reading time, the cover and the cards", () => {
        const html = renderToStaticMarkup(
            <PostArticle post={post} basePath="/journal" />,
        );
        expect(html).toContain('href="/journal"');
        expect(html).toContain("All posts");
        expect(html).toContain("What changes in March.");
        expect(html).toContain(">AV<");
        expect(html).toContain("Asha Verma");
        expect(html).toContain("28 November 2026");
        expect(html).toContain(", 3 minute read");
        expect(html).toContain('alt="The front desk"');
        expect(html).toContain('data-post-card="service"');
        expect(html).toContain("News");
        expect(html).not.toContain("Not published");
    });

    it("names the way back by the journal page's title", () => {
        const html = renderToStaticMarkup(
            <PostArticle post={post} basePath="/journal" backLabel="Journal" />,
        );
        expect(html).toContain("Journal</a>");
        expect(html).not.toContain("All posts");
    });

    it("draws no cover, author mark or way back when there are none", () => {
        const html = renderToStaticMarkup(
            <PostArticle
                post={{ ...post, image: null, author: null, category: null }}
            />,
        );
        expect(html).not.toContain("<img");
        expect(html).not.toContain(">AV<");
        expect(html).not.toContain("All posts");
        expect(html).toContain("3 minute read");
    });

    it("still says Not published in a preview of a draft", () => {
        const html = renderToStaticMarkup(
            <PostArticle post={{ ...post, publishedAt: null, live: false }} />,
        );
        expect(html).toContain("Not published");
        expect(html).toContain("Not dated yet");
    });
});
