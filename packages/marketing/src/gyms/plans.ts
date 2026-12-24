import type { Catalog } from "@saroh/pricing-catalog";
import { cellOf } from "@saroh/pricing-catalog";

import type {
    PlanCardView,
    PricingPageModel,
    PricingView,
} from "../pricing/pricing-model";

/** A plan as the gyms page sells it: the catalogue's figures in a gym's words. */
export interface GymPlan {
    id: string;
    name: string;
    main: boolean;
    month: GymPrice;
    year: GymPrice;
    lines: string[];
    /** One start link per cycle, from the site. */
    start: Record<Cycle, { href: string; label: string }>;
}
export interface GymPrices {
    plans: GymPlan[];
    /** Whether the catalogue sells yearly now. */
    yearly: boolean;
}
type Cycle = "month" | "year";
export interface GymPrice {
    price: string;
    per: string;
    note: string;
}

export interface GymPlanWords {
    site: string;
    domain: string;
    payments: string;
    /** Free's line where its plan takes no online payments. */
    noPayments: string;
    memberships: string;
    trainers: string;
    branches: string;
}

const COUNT = ["no", "one", "two", "three", "four", "five"];

/** The plans this page sells; the largest is one link away, on /pricing. */
const SHOWN = ["free", "grow", "pro"];

/**
 * A plan's lines, each from its catalogue cell, so a changed limit or a row
 * the edition doesn't have changes the page by itself. A later plan says only
 * what differs from the one before it.
 */
export function gymPlanLines(
    catalog: Catalog,
    planId: string,
    words: GymPlanWords,
    /** Rows this edition doesn't sell yet, whatever the catalogue says. */
    hidden: ReadonlySet<string> = new Set(),
): string[] {
    const linesOf = (id: string) => {
        const cell = (module: string) => {
            const m = catalog.modules.find((x) => x.id === module);
            if (m?.pricing !== "show" || hidden.has(module)) return null;
            const c = cellOf(m, id);
            return c.inc ? { card: c.card, text: c.text } : null;
        };
        const site = cell("website");
        const bookings = cell("bookings");
        const limit = bookings?.text ?? "";
        const then = limit.indexOf(", then ");
        const packs = then < 0 ? "" : limit.slice(then);
        const people = parseInt(cell("members")?.text ?? "", 10);
        const ask = cell("ask-ai");
        const free = catalog.plans.find((p) => p.id === id)?.pricePaise === 0;
        const branches = cell("locations")?.card;
        const own = /own domain/i.test(site?.text ?? "");
        // Free leads with the site; a paid plan with what it adds for a gym.
        return [
            site && !own && words.site,
            branches?.replace(/\bplaces\b/, words.branches),
            !free && cell("payments") && words.payments,
            cell("subscriptions") && words.memberships,
            bookings?.card && bookings.card.replace(/^Up to /, "") + packs,
            free && (cell("payments") ? words.payments : words.noPayments),
            people === 1
                ? "Just you"
                : people > 1 &&
                  (cell("roles")
                      ? `${people} people, with custom roles`
                      : `You and ${COUNT[people - 1] ?? people - 1} ${words.trainers}`),
            own && words.domain,
            ask?.text && `Ask AI, ${ask.text}`,
        ].filter((line): line is string => Boolean(line));
    };
    const at = SHOWN.indexOf(planId);
    const before = new Set(at > 0 ? linesOf(SHOWN[at - 1]) : []);
    return linesOf(planId).filter((line) => !before.has(line));
}

/** The price, its period, and the offer line under it, as the cards show them. */
function priceOf(card: PlanCardView, notice: PricingView["notice"]): GymPrice {
    if (!card.cta.paid) return { price: card.price, per: "", note: card.sub };
    const by = /^Sign up by [^.]+\./.exec(notice?.body ?? "")?.[0];
    const note = card.head
        ? `${card.head}.${card.was && by ? ` ${by}` : ""}`
        : (card.then ?? card.sub);
    return { price: card.price, per: card.per, note };
}

/** The page's plans, from the site's own pricing model and its catalogue. */
export function gymPrices(
    model: PricingPageModel,
    catalog: Catalog,
    words: GymPlanWords,
    /** The site's start button for a plan: the only thing here a site builds. */
    start: (
        cta: PlanCardView["cta"],
        id: string,
        cycle: Cycle,
    ) => GymPlan["start"][Cycle],
    hidden?: ReadonlySet<string>,
): GymPrices {
    const months = model.views["month-excl"];
    const years = model.views["year-excl"];
    const plans = SHOWN.flatMap((id) => {
        const month = months.plans.find((p) => p.id === id);
        if (!month) return [];
        const year = years.plans.find((p) => p.id === id) ?? month;
        return {
            id,
            name: month.name,
            main: id === "grow",
            month: priceOf(month, months.notice),
            year: priceOf(year, years.notice),
            lines: gymPlanLines(catalog, id, words, hidden),
            start: {
                month: start(month.cta, id, "month"),
                year: start(month.cta, id, "year"),
            },
        };
    });
    return { plans, yearly: model.yearly !== null };
}
