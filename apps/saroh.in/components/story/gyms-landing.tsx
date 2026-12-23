import { GymsPage } from "@saroh/marketing/gyms/gyms-page";
import { gymPlans } from "@saroh/marketing/gyms/plans";

import { GYM_PLAN_WORDS, gymsPage as words } from "@/content/gyms-page";
import { cta } from "@/lib/links";
import type { readLivePricingVersion } from "@/lib/pricing";
import { pricingPageModel } from "@/lib/pricing-view";

type PricingRead = Awaited<ReturnType<typeof readLivePricingVersion>>;

/** The design's button words once sign-up is open; before that, the builder's own. */
const start = (label: string, ask: Parameters<typeof cta>[0]) => {
    const action = cta(ask);
    return {
        href: action.href,
        label: action.mode === "open" ? label : action.label,
    };
};

/** `/for/gyms` as redrawn, with rupee prices from the published catalogue. */
export function GymsLanding({ src, read }: { src: string; read: PricingRead }) {
    const model = read ? pricingPageModel(read.catalog, read.offers) : null;
    return (
        <GymsPage
            words={words}
            src={src}
            start={(place, label) => start(label, { src: `${src}-${place}` })}
            prices={
                read && model
                    ? {
                          yearly: model.yearly !== null,
                          plans: gymPlans(
                              model,
                              read.catalog,
                              GYM_PLAN_WORDS,
                          ).map((p) => {
                              const link = (cycle: "month" | "year") =>
                                  start(words.prices.plans[p.id].cta, {
                                      src: `${src}-${p.id}`,
                                      plan: p.cta.plan,
                                      planName: p.cta.planName,
                                      paid: p.cta.paid,
                                      cycle,
                                  });
                              return {
                                  ...p,
                                  start: {
                                      month: link("month"),
                                      year: link("year"),
                                  },
                              };
                          }),
                      }
                    : null
            }
        />
    );
}
