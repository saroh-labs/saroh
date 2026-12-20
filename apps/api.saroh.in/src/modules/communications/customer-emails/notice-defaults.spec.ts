// 20 Dec: every notice a business sends is editable; Saroh's document says
// what `renderNotice` says today, in every case.
import {
    DEFAULT_BUSINESS_LOOK,
    parseBusinessDocument,
    renderBlocks,
} from "@saroh/email-blocks";

import type { NoticeVars } from "../../site-accounts/notices";
import { renderNotice } from "../../site-accounts/notices";
import type { NoticeTemplate } from "../transactional";
import {
    escapeHtml,
    NOTICE_TEMPLATES,
    SECRET_LINK_SLOT,
} from "../transactional";
import { defaultDocument, lockedProblem, sampleDetails } from "./defaults";
import {
    NOTICE_SHAPES,
    noticeDetailLabels,
    noticeDetails,
    noticeSample,
} from "./notice-defaults";

const sample = (kind: NoticeTemplate) =>
    noticeSample(kind, {
        business: "Rye <&> Co.",
        currency: "INR",
        timeZone: "Asia/Kolkata",
        now: new Date("2026-12-17T05:30:00.000Z"),
    });

const draw = (vars: NoticeVars) =>
    renderBlocks({
        look: DEFAULT_BUSINESS_LOOK,
        brand: { kind: "business", name: "Rye <&> Co." },
        doc: defaultDocument(vars.kind),
        details: noticeDetails(vars),
    });

const hrefs = (html: string) =>
    [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).sort();

describe("the notice defaults", () => {
    it.each(NOTICE_TEMPLATES)(
        "%s says today's subject, sentence and link",
        (kind) => {
            const vars = sample(kind);
            const today = renderNotice(vars);
            const out = draw(vars);
            expect(out.subject).toBe(today.subject);
            const def = noticeDetails(vars);
            expect(out.html).toContain(escapeHtml(def.sentence));
            // The same links as today's email: at most one, the slot kept.
            expect(hrefs(out.html)).toEqual(hrefs(today.body));
            expect(hrefs(today.body).length).toBeLessThanOrEqual(1);
            expect(out.html).not.toContain("<&>");
        },
    );

    it.each(NOTICE_TEMPLATES)(
        "%s offers every detail its document uses, and fills each one",
        (kind) => {
            const doc = defaultDocument(kind);
            expect(() => parseBusinessDocument(doc)).not.toThrow();
            expect(lockedProblem(kind, doc)).toBeNull();
            const used = [
                ...JSON.stringify(doc).matchAll(/"detail":"(\w+)"/g),
            ].map((m) => m[1]);
            const offered = noticeDetailLabels(kind).map((x) => x.key);
            const filled = Object.keys(noticeDetails(sample(kind)));
            for (const key of used) expect(offered).toContain(key);
            for (const key of offered) expect(filled).toContain(key);
            // A sample preview never shows a send-time slot.
            expect(JSON.stringify(sampleDetails(kind, "INR"))).not.toContain(
                "{{",
            );
        },
    );

    it("carries the secret link as the send job's slot, on a locked button", () => {
        const out = draw(sample("AUTOPAY_FAILED"));
        expect(out.html).toContain(`href="${SECRET_LINK_SLOT}"`);
        expect(NOTICE_SHAPES.AUTOPAY_FAILED.secret).toBe(true);
        const doc = defaultDocument("AUTOPAY_FAILED");
        expect(
            lockedProblem("AUTOPAY_FAILED", {
                ...doc,
                blocks: doc.blocks.filter((b) => b.type !== "button"),
            }),
        ).not.toBeNull();
        expect(
            lockedProblem("AUTOPAY_FAILED", {
                ...doc,
                blocks: doc.blocks.map((b) =>
                    b.type === "button"
                        ? { ...b, href: { url: "https://example.com" } }
                        : b,
                ),
            }),
        ).not.toBeNull();
    });

    it("draws no button, list or quote a case doesn't have", () => {
        const cancelled = draw(sample("BOOKING_CANCELLED"));
        expect(cancelled.html).not.toContain("href=");
        const vars = sample("ENQUIRY_RECEIVED");
        if (vars.kind !== "ENQUIRY_RECEIVED") throw new Error("kind");
        const quiet = draw({
            ...vars,
            enquiry: { ...vars.enquiry, message: null },
        });
        expect(quiet.html).not.toContain("You wrote");
        expect(quiet.html).not.toContain("<table");
        const quoted = draw(vars);
        expect(quoted.html).toContain("You wrote:");
        expect(quoted.html).toContain("Do you open on Sundays?");
    });

    it("lists a course's sessions, a line each", () => {
        const out = draw(sample("COURSE_ENROLLED"));
        expect(out.html).toContain("Your sessions:");
        expect(out.html).toMatch(/<p[^>]*>[^<]+<br>[^<]+<\/p>/);
    });

    it("greets by name, or says Hello where today's has no name", () => {
        expect(draw(sample("BOOKING_CONFIRMED")).html).toContain("Hi Meera,");
        expect(draw(sample("BACK_IN_STOCK")).html).toContain("Hello,");
    });
});
