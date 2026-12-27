import type {
    BatchActions,
    EnquiryThread,
    PacksFeed,
    PlansFeed,
    PricesActions,
    ProductGridFeed,
    ServicesFeed,
    SignInOptions,
} from "@saroh/site-blocks";
import {
    modulePageTopOf,
    PageSections,
    reachOf,
    timetablePageOf,
    townOf,
} from "@saroh/site-blocks";

import { sendMessage } from "@/app/[domain]/account/messages/actions";
import {
    buyPack,
    joinPlan,
    joinStartAutopay,
    packPayment,
    planJoinStanding,
} from "@/app/[domain]/account/plan/actions";
import { SIGN_IN_API } from "@/app/[domain]/account/sign-in-api";
import { bookSignedIn, creditFor } from "@/app/[domain]/book/actions";
import {
    batchStanding,
    joinBatch,
    leaveBatch,
    takeBatchPlace,
} from "@/app/[domain]/book/batches/actions";
import { accountAreaOn } from "@/lib/account-area";
import { publicApiUrl } from "@/lib/api-url";
import { getSignedInCustomer } from "@/lib/customer-session";
import { frontDoorFor } from "@/lib/front-door";
import type { PublicationPage, PublicationSnapshot } from "@/lib/publication";
import { getJournalFeed } from "@/lib/publication";
import { routeStatesFor } from "@/lib/route-states";
import { getCheckoutOptions } from "@/lib/shop-checkout";
import { enquiryPagePath } from "@/lib/shop-checkout-shape";
import { getSignInOptions } from "@/lib/sign-in";
import { getSiteContact } from "@/lib/site-contact";
import { getPacksFeed, getTimetablePacksHref } from "@/lib/site-packs";
import { getPlansFeed } from "@/lib/site-plans";
import { getProductGridFeeds } from "@/lib/site-product-grids";
import { resolveVariant } from "@saroh/block-contract";

/**
 * One published page's sections, as the live site draws them: home, `[slug]`
 * and the Book and Shop pages at `/book` and `/shop` (G15), so a page is
 * drawn one way wherever its address is.
 *
 * The Journal's posts (G10), the plans (G9) and class packs (G20) on sale
 * and each Product grid's products (G12) are read only when the page draws
 * their block.
 */
export async function PublishedPage({
    page,
    snapshot,
    siteId,
    serviceLists,
    productGrids: givenGrids,
}: {
    page: PublicationPage;
    snapshot: PublicationSnapshot;
    siteId: string | null;
    /** Each services list's services, by section index: a Book page's. */
    serviceLists?: readonly (ServicesFeed | undefined)[];
    /** The Product grids' feeds, when the route read them (a Shop page). */
    productGrids?: readonly (ProductGridFeed | undefined)[];
}) {
    const [journal, plans, packs, productGrids, packsHref] = await Promise.all([
        getJournalFeed(page.sections, snapshot, siteId),
        getPlansFeed(page.sections, snapshot, siteId),
        getPacksFeed(page.sections, snapshot, siteId),
        givenGrids ??
            getProductGridFeeds(
                page.sections,
                siteId,
                page.kind === "SHOP" || page.path === "/shop",
            ),
        // A By class Timetable's pack line (D19): the packs read, shared.
        getTimetablePacksHref(page.sections, snapshot, siteId),
    ]);
    const [prices, thread, contact, frontDoor, routes, checkout, batches] =
        await Promise.all([
            pricesActions(snapshot.site.name, plans, packs),
            threadActions(snapshot.site.name, page.sections),
            // How to reach the business, for a booking block with no time to
            // offer, the questions' and enquiry layouts' ways to ask (U6), and
            // its town for a hero's no-photo Stamp: the layout's own read
            // (shared through `cache`), and only on a page that draws one.
            siteId &&
            page.sections.some((s) =>
                ["booking", "hero", "faq", "enquiry", "timetable"].includes(
                    s.type,
                ),
            )
                ? getSiteContact(siteId)
                : null,
            // Under a look, the hero's way in beside its button (U6): the
            // booking page, else the shop. The header's own reads, shared.
            frontDoorFor({
                siteId,
                look: snapshot.site.look,
                sections: page.sections,
                pages: snapshot.pages,
                home: page.isHome === true,
                chrome: snapshot.site.style?.chrome,
            }),
            // Whether the shop and bookings are on, for a hero or Big button
            // that goes to them (KTD-9): the header's own reads, shared.
            routeStatesFor(siteId, page.sections, snapshot.site.look),
            // A hero Shelf's Add fills the bag only where the site takes
            // orders now (D22): the header's own read, shared.
            siteId && page.sections.some((s) => s.type === "hero")
                ? getCheckoutOptions(siteId).catch(() => null)
                : null,
            batchesActions(snapshot, page.sections),
        ]);

    return (
        <PageSections
            sections={page.sections}
            // A module page opens with its title (DEC-073 #9).
            top={modulePageTopOf(page)}
            apiUrl={publicApiUrl()}
            bookHref="/book"
            siteId={siteId}
            journal={journal}
            plans={plans}
            packs={packs}
            packsHref={packsHref}
            prices={prices}
            thread={thread}
            productGrids={productGrids}
            serviceLists={serviceLists}
            reach={reachOf(contact)}
            // With the name, a no-photo hero's Stamp, drawn in the HTML.
            town={townOf(contact?.places[0]?.address)}
            // Next open's "Ask us" when nothing is open.
            askHref={enquiryPagePath(snapshot)}
            // For a closing band whose content gives no heading, and the
            // hero's Stamp.
            siteName={snapshot.site.name}
            look={snapshot.site.look}
            frontDoor={frontDoor}
            routes={routes}
            // A gym look's links to its classes, from a page without them.
            timetablePage={timetablePageOf(snapshot.pages, page.path)}
            bagSite={checkout?.canOrder ? siteId : null}
            // Under a look, a Timetable's "1 pack class" (U7): the booking
            // page's own credit read, called from the browser with the
            // visitor's session, so this page's HTML stays the same for
            // everyone. Classic's timetable never asks.
            credit={
                snapshot.site.look &&
                page.sections.some((s) => s.type === "timetable")
                    ? creditFor
                    : undefined
            }
            // A Timetable's weekly batches (DEC-315): signing in and joining.
            batches={batches}
            // A customer's page: never the owner's preview, so nothing that
            // speaks to the owner ("No photo yet") is ever drawn here.
            isOwnerPreview={false}
        />
    );
}

/**
 * The Contact page's form for a signed-in customer (A13): it writes to
 * their thread with the business instead of starting an enquiry. Only on a
 * page with a form, while the account area is on (SITE_ACCOUNT_AREA, the
 * switch the account's Messages sit behind), and when someone is signed in;
 * otherwise the form is the public enquiry, as before.
 */
async function threadActions(
    businessName: string,
    sections: PublicationPage["sections"],
): Promise<EnquiryThread | null> {
    if (!sections.some((s) => s.type === "enquiry")) return null;
    if (!accountAreaOn()) return null;
    const customer = await getSignedInCustomer().catch(() => null);
    if (!customer) return null;
    return {
        businessName,
        customer,
        send: sendMessage,
        messagesHref: "/account/messages",
    };
}

/**
 * Join and Buy's actions (G20), for a page whose Plans or Class packs block
 * can be paid for online: who is signed in, how to sign in, and the
 * server actions. Only while the account area is switched on
 * (SITE_ACCOUNT_AREA): without it there is no signing in, and the blocks
 * ask about joining or the pack instead. Who is signed in is read only
 * here, so every other page costs nothing extra.
 */
async function pricesActions(
    businessName: string,
    plans: PlansFeed | undefined,
    packs: PacksFeed | undefined,
): Promise<PricesActions | null> {
    const payable =
        (plans?.payOnline === true && plans.plans.length > 0) ||
        (packs?.payOnline === true && packs.packs.length > 0);
    if (!payable || !accountAreaOn()) return null;
    const [customer, options] = await Promise.all([
        getSignedInCustomer().catch(() => null),
        getSignInOptions().catch((): SignInOptions | null => null),
    ]);
    return {
        businessName,
        customer,
        signInOptions: options ?? {
            businessName,
            phone: null,
            challenge: { required: false, siteKey: null },
        },
        signIn: SIGN_IN_API,
        join: {
            join: joinPlan,
            standing: planJoinStanding,
            // The join's eMandate step (D12).
            startAutopay: joinStartAutopay,
        },
        packs: { buy: buyPack, standing: packPayment },
        accountHref: "/account/plan",
    };
}

/**
 * A Timetable's weekly batches (DEC-315): who is signed in, how to sign
 * in, and the server actions to join, wait and book one class. Only on a
 * page with a batches timetable, while the account area is on; otherwise
 * the cards show, and one class books on the booking page.
 */
async function batchesActions(
    snapshot: PublicationSnapshot,
    sections: PublicationPage["sections"],
): Promise<BatchActions | null> {
    const batches = sections.some(
        (s) =>
            s.type === "timetable" &&
            resolveVariant("timetable", s.content) === "batches",
    );
    if (!batches || !accountAreaOn()) return null;
    const businessName = snapshot.site.name;
    const [customer, options] = await Promise.all([
        getSignedInCustomer().catch(() => null),
        getSignInOptions().catch((): SignInOptions | null => null),
    ]);
    const plansPage = snapshot.pages.find((p) =>
        p.sections.some((s) => s.type === "plans"),
    );
    return {
        businessName,
        customer,
        signInOptions: options ?? {
            businessName,
            phone: null,
            challenge: { required: false, siteKey: null },
        },
        signIn: SIGN_IN_API,
        standing: batchStanding,
        join: joinBatch,
        take: takeBatchPlace,
        leave: leaveBatch,
        credit: creditFor,
        book: bookSignedIn,
        membershipsHref: !plansPage
            ? "/"
            : plansPage.isHome
              ? "/"
              : plansPage.path.startsWith("/")
                ? plansPage.path
                : `/${plansPage.path}`,
    };
}
