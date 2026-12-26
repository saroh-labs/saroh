import { GymsPage } from "@saroh/marketing/gyms/gyms-page";
import { gymPrices } from "@saroh/marketing/gyms/plans";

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
export function GymsLanding(props: {
    page: SitePage;
    pricing: Awaited<ReturnType<typeof readPricing>>;
    plansOn: boolean;
}) {
    const { page, plansOn } = props;
    const words = gymsPage(NOT_ON_GLOBAL_YET.has("subscriptions"));
    const catalog = plansOn ? props.pricing?.catalog : null;
    const prices = catalog
        ? gymPrices(
              pricingModel(catalog, plansOn),
              catalog,
              GYM_PLAN_WORDS,
              (cta, id, cycle) => ({
                  label: words.prices.plans[id].cta,
                  href: signupHref(
                      `${SRC}-${id}`,
                      cta.paid ? { plan: cta.plan, cycle } : {},
                  ),
              }),
              NOT_ON_GLOBAL_YET,
          )
        : null;
    const questions = words.faq.map(({ q, a }) => ({ question: q, answer: a }));
    return (
        <div data-page-type={page.type}>
            <JsonLd data={[...pageSchema(page), faqSchema(questions)]} />
            <GymsPage
                words={words}
                src={SRC}
                start={(place, label) => ({
                    href: signupHref(`${SRC}-${place}`),
                    label,
                })}
                prices={prices}
            />
        </div>
    );
}
