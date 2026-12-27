// 20 Dec: every notice a business sends is editable; Saroh's document says
// what `renderNotice` says today, in every case.
import {
    DEFAULT_BUSINESS_LOOK,
    parseBusinessDocument,
    renderBlocks,
} from "@saroh/email-blocks";

import type { NoticeVars } from "../../site-accounts/notices";
import { noticeDefinition, renderNotice } from "../../site-accounts/notices";
import type { NoticeTemplate } from "../transactional";
import { NOTICE_TEMPLATES, SECRET_LINK_SLOT } from "../transactional";
import { defaultDocument, lockedProblem, sampleDetails } from "./defaults";
import {
    NOTICE_WORDS,
    noticeDetailLabels,
    noticeDetails,
    noticeSample,
    noticeSampleDetails,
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

type Run = { text: string } | { detail: string };
const words = (runs: readonly Run[], details: Record<string, string>) =>
    runs
        .map((r) => ("detail" in r ? (details[r.detail] ?? "") : r.text))
        .join("");

const REMINDERS: NoticeTemplate[] = [
    "BOOKING_REMINDER",
    "BOOKING_REMINDER_SOON",
];

/** Every case a notice's words pick between, from its sample. */
function cases(kind: NoticeTemplate): NoticeVars[] {
    const v = sample(kind);
    const at = new Date("2026-12-24T05:30:00.000Z");
    const money = (state: string, extra = {}) =>
        ({ state, amountMinor: 50000, currency: "INR", ...extra }) as never;
    switch (v.kind) {
        case "BOOKING_CONFIRMED":
        case "BOOKING_LAPSED":
            return [v, { ...v, booking: { ...v.booking, staff: "Asha" } }];
        case "BOOKING_MOVED": {
            const b = v.booking;
            return [
                v,
                { ...v, booking: { ...b, staff: "Asha" } },
                { ...v, booking: { ...b, fromStartAt: null } },
                { ...v, booking: { ...b, byCustomer: true } },
                { ...v, booking: { ...b, staff: "Asha", reassigned: true } },
                {
                    ...v,
                    booking: {
                        ...b,
                        staff: "Asha",
                        reassigned: true,
                        fromStartAt: b.startAt,
                    },
                },
            ];
        }
        case "BOOKING_CANCELLED": {
            const b = v.booking;
            return [
                v,
                { ...v, booking: { ...b, byCustomer: true } },
                { ...v, booking: { ...b, money: money("REFUNDED") } },
                {
                    ...v,
                    booking: {
                        ...b,
                        classCancelled: true,
                        money: money("BY_HAND"),
                    },
                },
                {
                    ...v,
                    booking: {
                        ...b,
                        classCancelled: true,
                        classReason: "Teacher ill",
                    },
                },
            ];
        }
        case "WAITLIST_CLASS_CANCELLED":
            return [v, { ...v, waitlist: { ...v.waitlist, reason: "Rain" } }];
        case "BOOKING_REMINDER":
        case "BOOKING_REMINDER_SOON": {
            const r = v.reminder;
            return [
                v,
                { ...v, reminder: { ...r, late: true } },
                { ...v, reminder: { ...r, late: true, hideCancel: true } },
                { ...v, reminder: { ...r, freeUntil: null, staff: null } },
                {
                    ...v,
                    reminder: {
                        ...r,
                        links: "CODE",
                        link: "https://example.com/account/bookings/b1",
                    },
                },
                {
                    ...v,
                    reminder: {
                        ...r,
                        address: "Plot 18, Sector 44, Gurugram",
                        ownLine: "Bring a towel.",
                        isClass: false,
                    },
                },
            ];
        }
        case "ORDER_PLACED": {
            const p = v.placed;
            return [
                v,
                { ...v, placed: { ...p, payOnHandover: true } },
                {
                    ...v,
                    placed: {
                        ...p,
                        payOnHandover: true,
                        fulfilment: "SHIPPING",
                    },
                },
                {
                    ...v,
                    placed: {
                        ...p,
                        payOnHandover: true,
                        fulfilment: "DIGITAL",
                    },
                },
                { ...v, placed: { ...p, updates: "NONE" } },
                {
                    ...v,
                    placed: {
                        ...p,
                        fulfilment: "LOCAL_DELIVERY",
                        updates: "EMAIL",
                        deliveryUpdates: true,
                    },
                },
            ];
        }
        case "ORDER_READY":
            return [v, { ...v, order: { ...v.order, pickup: false } }];
        case "ORDER_HANDED_OVER": {
            const o = v.order;
            return [
                v,
                { ...v, order: { ...o, stage: "OUT_FOR_DELIVERY" } },
                { ...v, order: { ...o, courier: null, trackingNumber: null } },
            ];
        }
        case "ORDER_TRACKING":
            return [
                v,
                {
                    ...v,
                    delivery: {
                        ...v.delivery,
                        courier: null,
                        trackingNumber: null,
                    },
                },
            ];
        case "COURSE_ENROLLED":
        case "COURSE_CANCELLED": {
            const c = v.course;
            return [
                v,
                { ...v, course: { ...c, online: true, sessions: [at] } },
                { ...v, course: { ...c, sessions: [] } },
                { ...v, course: { ...c, money: money("OPEN") } },
                { ...v, course: { ...c, money: { state: "VOID" } } },
            ];
        }
        case "PACK_LOW":
        case "PACK_EXPIRING":
            return [
                v,
                { ...v, pack: { ...v.pack, left: 1, unit: "session" } },
                { ...v, pack: { ...v.pack, left: 4 } },
            ];
        case "REFUND_SENT":
            return [
                v,
                { ...v, refund: { ...v.refund, about: null, method: null } },
            ];
        case "AUTOPAY_FAILED":
            return [v, { ...v, autopay: { ...v.autopay, payOnline: false } }];
        case "THREAD_REPLY":
            return [
                v,
                {
                    ...v,
                    reply: { ...v.reply, replies: ["One", "Two"], link: null },
                },
            ];
        case "MEMBERSHIP_ENDING":
            return [
                v,
                { ...v, ending: { ...v.ending, renewalWaiting: true } },
                { ...v, ending: { ...v.ending, paymentComing: true } },
            ];
        case "MEMBERSHIP_JOINED":
        case "MEMBERSHIP_PAUSED":
        case "MEMBERSHIP_RESUMED":
        case "MEMBERSHIP_PLAN_CHANGED":
        case "MEMBERSHIP_CANCELLED":
        case "MEMBERSHIP_KEPT": {
            const m = v.membership;
            const of = {
                MEMBERSHIP_JOINED: ["JOINED", "STARTS_LATER"],
                MEMBERSHIP_PAUSED: ["PAUSED", "PAUSED_OPEN"],
                MEMBERSHIP_RESUMED: ["RESUMED"],
                MEMBERSHIP_PLAN_CHANGED: [
                    "PLAN_CHANGE_BOOKED",
                    "PLAN_CHANGE_CALLED_OFF",
                    "PLAN_CHANGED",
                ],
                MEMBERSHIP_CANCELLED: ["CANCELLED_NOW", "CANCELS_AT_END"],
                MEMBERSHIP_KEPT: ["KEPT"],
            }[v.kind] as (typeof m.variant)[];
            return of.flatMap((variant) => [
                { ...v, membership: { ...m, variant } },
                // Set to end, with an autopay payment on its way.
                {
                    ...v,
                    membership: {
                        ...m,
                        variant,
                        endsAt: m.on,
                        paymentComing: true,
                    },
                },
                {
                    ...v,
                    membership: {
                        ...m,
                        variant,
                        priceMinor: null,
                        classes: null,
                        toPlan: null,
                        on: variant === "KEPT" ? null : m.on,
                    },
                },
            ]);
        }
        default:
            return [v];
    }
}

describe("the notice defaults, word for word", () => {
    it.each(NOTICE_TEMPLATES)(
        "%s says today's subject and sentence in every case",
        (kind) => {
            for (const vars of cases(kind)) {
                const today = renderNotice(vars);
                const details = noticeDetails(vars);
                const def = NOTICE_WORDS[kind];
                expect(words(def.subject, details)).toBe(today.subject);
                expect(words(def.sentence, details)).toBe(
                    noticeDefinition(kind).sentence(vars),
                );
                expect(draw(vars).subject).toBe(today.subject);
                expect(hrefs(draw(vars).html)).toEqual(hrefs(today.body));
            }
        },
    );
});

describe("the notice defaults", () => {
    it.each(NOTICE_TEMPLATES)(
        "%s says today's subject, sentence and link",
        (kind) => {
            const vars = sample(kind);
            const today = renderNotice(vars);
            const out = draw(vars);
            expect(out.subject).toBe(today.subject);
            expect(out.html).toContain("<h1");
            // The same links as today's email: at most one, the slot kept.
            expect(hrefs(out.html)).toEqual(hrefs(today.body));
            // A reminder carries Move and Cancel on its one signed link, and
            // the plain link under them (DEC-314).
            if (!REMINDERS.includes(kind)) {
                expect(hrefs(today.body).length).toBeLessThanOrEqual(1);
            }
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
        expect(NOTICE_WORDS.AUTOPAY_FAILED.button?.secret).toBe(true);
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

    it("a reminder's heading reads as one sentence", () => {
        expect(draw(sample("BOOKING_REMINDER")).html).toContain(
            "See you tomorrow, ",
        );
    });

    it("words a reminder's sample with the business's own choices", () => {
        const words = (choices: Parameters<typeof noticeSampleDetails>[3]) =>
            noticeSampleDetails("BOOKING_REMINDER", "INR", "Rye", choices);
        expect(words({}).rule).toContain("until 10:00 pm today");
        expect(words({ freeCancelHours: 2 }).lead).toContain(
            "until 8:00 am tomorrow",
        );
        const none = words({
            freeCancelHours: null,
            staff: "Priya",
            ownLine: "Bring a towel.",
        });
        expect(none.rule).toBe("");
        expect(none.lead).toBe(
            "A reminder of your Morning class with Priya, tomorrow at 10:00 am. Bring a towel.",
        );
    });

    it("greets by name, or says Hello where today's has no name", () => {
        expect(draw(sample("BOOKING_CONFIRMED")).html).toContain("Hi Meera,");
        expect(draw(sample("BACK_IN_STOCK")).html).toContain("Hello,");
    });
});
