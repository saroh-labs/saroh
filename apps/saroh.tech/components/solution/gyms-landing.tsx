import { GymsPage } from "@saroh/marketing/gyms/gyms-page";
import { gymPlans } from "@saroh/marketing/gyms/plans";

import { JsonLd } from "@/components/shared/json-ld";
import { GYM_PLAN_WORDS, gymsPage } from "@/content/gyms-page";
import type { readPricing } from "@/lib/plans";
import { NOT_ON_GLOBAL_YET, pricingModel } from "@/lib/plans";
import { faqSchema, pageSchema } from "@/lib/schema";
import type { SitePage } from "@/lib/site-map";
import { signupHref } from "@/site.config";

const SRC = "solutions-gyms";

/**
 * `/solutions/gyms` as redrawn, with dollar prices from the published
 * catalogue. No prices while no paid plan is on sale here.
 */
export function GymsLanding({
    page,
    pricing,
    plansOn,
}: {
    page: SitePage;
    pricing: Awaited<ReturnType<typeof readPricing>>;
    plansOn: boolean;
}) {
    const words = gymsPage(NOT_ON_GLOBAL_YET.has("subscriptions"));
    const catalog = plansOn ? (pricing?.catalog ?? null) : null;
    const model = catalog ? pricingModel(catalog, plansOn) : null;
    return (
        <div data-page-type={page.type}>
            <JsonLd
                data={[
                    ...pageSchema(page),
                    faqSchema(
                        words.faq.map(({ q, a }) => ({
                            question: q,
                            answer: a,
                        })),
                    ),
                ]}
            />
            <GymsPage
                words={words}
                src={SRC}
                start={(place, label) => ({
                    href: signupHref(`${SRC}-${place}`),
                    label,
                })}
                prices={
                    catalog && model
                        ? {
                              yearly: model.yearly !== null,
                              plans: gymPlans(
                                  model,
                                  catalog,
                                  GYM_PLAN_WORDS,
                                  NOT_ON_GLOBAL_YET,
                              ).map((p) => {
                                  const link = (cycle: "month" | "year") => ({
                                      label: words.prices.plans[p.id].cta,
                                      href: signupHref(
                                          `${SRC}-${p.id}`,
                                          p.cta.paid
                                              ? { plan: p.cta.plan, cycle }
                                              : {},
                                      ),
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
        </div>
    );
}
