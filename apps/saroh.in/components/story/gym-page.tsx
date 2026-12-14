import { ButtonLink } from "@saroh/marketing/button";
import { featurePictures } from "@saroh/marketing/story/cards";
import { GymStory } from "@saroh/marketing/story/gym-story";

import { SITE_FONTS } from "@/components/feature-pages/reach/site-fonts";
import { CtaLink } from "@/components/shared/buttons/cta-link";
import { ClaimName } from "@/components/story/claim-name";
import type {
    PlanCatalog,
    QuestionsProps,
} from "@/components/story/story-page";
import {
    FeaturesSection,
    Honest,
    PlanSection,
    Questions,
} from "@/components/story/story-page";
import { gymStory as G } from "@/content/gym-story";
import { home } from "@/content/home";
import { homeStory } from "@/content/home-story";

const WRAP = "mx-auto max-w-[1184px] px-[clamp(20px,5vw,48px)]";

/**
 * The gym story page between the site's header and footer (board "Live demo
 * gym page, features as rows", owner 12 and 13 Dec 2026): one member joining
 * and renewing, fee day twice, his three months, classes, the feature rows,
 * the unpaid fees calculator, where the money goes, the plan line, the
 * page's own questions (its /for/ file's) and the name box.
 */
export function GymPage({
    src,
    catalog,
    questions,
}: {
    src: string;
    catalog: PlanCatalog;
    questions: QuestionsProps["items"];
}) {
    const pictures = featurePictures(G.vis, {
        ...homeStory.features.pictures,
        stockNote: "",
    });
    return (
        <div className={SITE_FONTS}>
            <GymStory
                data={G}
                note={home.freeNote}
                actions={
                    <>
                        <CtaLink src={`${src}-hero`} size="kit" />
                        <ButtonLink
                            href="#story"
                            variant="secondary"
                            size="kit"
                        >
                            {G.follow}
                        </ButtonLink>
                    </>
                }
            >
                <FeaturesSection
                    title={G.features.title}
                    lead={G.features.lead}
                    groups={G.features.groups.map((g, i) => ({
                        ...g,
                        picture: pictures[i],
                    }))}
                />
            </GymStory>

            <PlanSection catalog={catalog} />

            <Questions title={G.faqTitle} items={questions} />

            <section
                id="claim"
                className={`${WRAP} mk-st-rv scroll-mt-24 pb-[104px]`}
            >
                <ClaimName
                    src={`${src}-claim`}
                    words={G.claim}
                    host="saroh.app"
                />
            </section>

            <Honest title={G.honest.title} line={G.honest.line} />
        </div>
    );
}
