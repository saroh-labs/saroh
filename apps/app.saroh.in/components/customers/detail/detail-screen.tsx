"use client";

import { showError, showSuccess, showUndo } from "@saroh/ui/toast";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { withPersonTabs } from "@/lib/contacts/person";
import { isRemovedContact } from "@/lib/crm/format";
import {
    restoreOffersAction,
    stopOffersAction,
} from "@/lib/customer-workspace/actions";
import type { CustomerDetail } from "@/lib/customer-workspace/detail";
import { shownDuplicates } from "@/lib/customer-workspace/merge";
import { pageMissing } from "@/lib/customer-workspace/packs";
import type {
    DuplicateSuggestion,
    IdentitySuggestion,
} from "@/lib/customer-workspace/service";
import { signsInLine } from "@/lib/customer-workspace/site-account";
import type {
    OrderFilter,
    ReviewsRead,
    Tab,
    TabKey,
    ThreadRead,
} from "@/lib/customer-workspace/view";
import {
    canStopOffers,
    crumbsUnderSell,
    initials,
    kindOf,
    owedLine,
    tabsFor,
} from "@/lib/customer-workspace/view";

import {
    AttentionCard,
    AttentionEditor,
    HeaderAttention,
    useAttention,
} from "@/components/customers/attention/attention";
import { AttentionSuggestions } from "@/components/customers/attention/attention-suggestions";
import { RequestBanner } from "@/components/customers/data-requests/request-banner";
import { useMoreActions } from "@/components/customers/more-actions/more-actions";
import { QuickLook } from "@/components/shared/forms/quick-look";
import { runAction } from "@/lib/api/run-action";
import type { DataRequestRow } from "@/lib/customer-workspace/data-requests-view";
import { requestsHref } from "@/lib/customer-workspace/data-requests-view";
import { useCustomerSave } from "@/lib/customers/use-customers";
import { cameFrom } from "@/lib/nav/use-nav-pathname";
import { InvoicesTab, SubscriptionsTab } from "./billing-tabs";
import { BookingsTab } from "./bookings-tab";
import { EDIT_OFF, Header } from "./header";
import { MessagesTab } from "./messages-tab";
import { Notes } from "./notes";
import { DuplicateNotice, PartialNotice, PossibleMatch } from "./notices";
import { OrdersTab } from "./orders-tab";

import type { ChipKey, SheetKey } from "@/lib/customer-workspace/person-chips";
import {
    fromTabQuery,
    headerBadges,
    PANEL_CHIPS,
} from "@/lib/customer-workspace/person-chips";
import { Overview } from "./overview";
import type { PackSale } from "./packs-tab";
import { useCustomerPacks } from "./packs-tab";
import { Failed } from "./parts";
import type { PersonActs } from "./person-all";
import { PersonActions, PersonAll } from "./person-all";
import { ReviewsTab } from "./reviews-tab";

/**
 * One customer page (DEC-316, FD-VG9-*), on Customer Detail's one read
 * rooted on the contact: the status header with its actions top right and
 * ⋯ More (Details, Edit details, merge, remove), the strip, then filter
 * chips over one timeline beside the side panel (`PersonAll`).
 *
 * Nothing the old tabs held is lost: each list (orders, bookings, packs,
 * the membership, invoices, notes) opens whole in a side sheet from its
 * chip's "See all"; Leads, Enquiries, Courses and Reviews are chips that
 * show their list in the feed's place; Messages opens in a side sheet from
 * the Message action. The chip, or the list open over it, lives in `?tab=`
 * (`fromTabQuery`), so old links land where they did.
 */
export function CustomerDetailScreen({
    d,
    tabQuery,
    sells,
    canWrite,
    canMerge,
    canRemove = false,
    canConsent,
    canSensitive,
    sensitiveRoles = null,
    userId,
    suggestions,
    duplicates,
    thread = null,
    reviews = null,
    canReplyReviews = false,
    canSeeConsents = false,
    whatsAppOn = false,
    packSale = null,
    canExtendPacks = false,
    nowIso,
    extra = [],
    actions = {},
    overviewExtra = null,
    crumbsSell,
    deleteWords,
    canRecordPayment = false,
    starts = [],
    dataRequest = null,
    visitsOn = false,
    canCheckIn = false,
    canSubs = false,
}: {
    d: CustomerDetail;
    /** `?tab=` as it came: a chip, or an old tab's list to open (`fromTabQuery`). */
    tabQuery?: string;
    /** The business sells (Commerce on): the crumbs say Sell › Customers. */
    sells: boolean;
    /** `contact:write`: edit, link, delete, add notes. */
    canWrite: boolean;
    /** `customer:merge`: merge with a duplicate (C10). */
    canMerge: boolean;
    /** `customer:remove`: remove their details for a privacy request (C11). */
    canRemove?: boolean;
    /** `consent:write`: record that they asked to stop. */
    canConsent: boolean;
    /** `customer:sensitive`: may mark a Needs attention note sensitive. */
    canSensitive: boolean;
    /**
     * The roles whose people can read a sensitive note (C12's tick,
     * DEC-073); null when they couldn't be read.
     */
    sensitiveRoles?: string[] | null;
    userId: string | null;
    suggestions: IdentitySuggestion[];
    /** Other records that look like the same person (C2). */
    duplicates: DuplicateSuggestion[];
    /** Their message thread (A13), for the Messages tab. */
    thread?: ThreadRead;
    /** Their product reviews (C6), for the Reviews tab. */
    reviews?: ReviewsRead;
    /** `product-review:write`: reply to and hide a review. */
    canReplyReviews?: boolean;
    /** `consent:read`: the Messages tab shows how they hear from you. */
    canSeeConsents?: boolean;
    /** The Messages module is on: WhatsApp is named and its switches shown. */
    whatsAppOn?: boolean;
    /** Selling them a pack (C7); null when this viewer may not. */
    packSale?: PackSale | null;
    /** `pack:write`: give one of their packs more days (E16). */
    canExtendPacks?: boolean;
    nowIso: string;
    /** The person page's own tabs, each with its panel (#869). */
    extra?: (Tab & { panel: ReactNode })[];
    /** A tab's actions, drawn above its panel. */
    actions?: Partial<Record<TabKey, ReactNode>>;
    /** What Overview shows after its own cards. */
    overviewExtra?: ReactNode;
    /** Crumbs under Sell › Customers; by default, `crumbsUnderSell`. */
    crumbsSell?: boolean;
    /**
     * The delete confirm's paragraph, with what deleting them ends
     * (`deleteQuestion`); by default the plain one, no counts.
     */
    deleteWords?: string;
    /** `invoice:write`: Record payment on each unpaid invoice (#869). */
    canRecordPayment?: boolean;
    /** New order, New booking for them (#247), in the header. */
    starts?: { label: string; href: string }[];
    /**
     * Their open "Ask to remove my data" request (DEC-172, #1107): the
     * page's one banner while it is open, the other notes left out.
     */
    dataRequest?: DataRequestRow | null;
    /** Check-in's visits are read here: Bookings on, the viewer reads it. */
    visitsOn?: boolean;
    /** Check in from the page (DEC-313): the viewer marks people present. */
    canCheckIn?: boolean;
    /** `subscription:write`: Pause and Resume on the membership card. */
    canSubs?: boolean;
}) {
    const { orgId, saved } = useCustomerSave();
    const now = new Date(nowIso);
    const kind = kindOf(d);
    const tabs = withPersonTabs(tabsFor(d, thread, reviews), extra);
    const [landed] = useState(() => fromTabQuery(tabQuery, tabs));
    const [chip, setChip] = useState<ChipKey>(landed.chip);
    const [sheet, setSheet] = useState<SheetKey | null>(landed.sheet);
    const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
    const [stopping, setStopping] = useState(false);
    const [details, setDetails] = useState(false);
    const noteRef = useRef<HTMLTextAreaElement>(null);
    const attention = useAttention({
        contactId: d.contact.id,
        attention: d.attention,
    });
    const name = d.contact.name;
    // Edit details and ⋯ More actions, and what each opens (C14).
    const more = useMoreActions({
        d,
        name,
        sells,
        canWrite,
        canMerge,
        canRemove,
        suggestions,
        duplicates,
        deleteWords,
        // A removal that answers their request lands where it reads Done.
        removedHref: dataRequest ? requestsHref("all") : undefined,
    });
    const first = d.contact.firstName?.trim()
        ? d.contact.firstName.trim()
        : (name.split(" ")[0] ?? name);
    // Their packs (C7): the tab, and selling and extending from here.
    const packs = useCustomerPacks({
        d,
        sale: packSale,
        canExtend: canExtendPacks,
        first,
        nowIso,
    });

    // The chip, or the list open over it, lives in `?tab=`, changed in
    // place so a link opens the same view.
    const keep = (key: string) => {
        const url = new URL(window.location.href);
        if (key === "all") url.searchParams.delete("tab");
        else url.searchParams.set("tab", key);
        window.history.replaceState(null, "", url.pathname + url.search);
    };
    const go = (key: ChipKey) => {
        setChip(key);
        keep(key);
    };
    // The note box is hidden under Leads, Enquiries, Courses and Reviews:
    // All is drawn first, so there is a box to land in.
    const addNote = () => {
        if ((PANEL_CHIPS as readonly string[]).includes(chip)) {
            flushSync(() => go("all"));
        }
        noteRef.current?.focus();
    };
    const open = (key: SheetKey | null) => {
        setSheet(key);
        keep(key ?? chip);
    };

    async function stop() {
        const res = await runAction(
            () => stopOffersAction(d.contact.id, orgId),
            { setBusy: setStopping },
        );
        if (!res) return;
        if (!res.ok) return showError(res.error);
        void saved();
        const said = `Recorded: no more offers to ${name}.`;
        // Undo puts back the yes they gave; with no yes on record there is
        // nothing to put back, and inventing one would be a false consent.
        if (d.consent?.status !== "GRANTED") return showSuccess(said);
        showUndo(said, async () => {
            const back = await restoreOffersAction(d.contact.id, orgId);
            if (back.ok) await saved();
            return back;
        });
    }

    const panel = (tab: TabKey) => {
        const own = extra.find((t) => t.key === tab);
        if (own) return own.panel;
        switch (tab) {
            case "ord":
                return d.orders ? (
                    <OrdersTab
                        rows={d.orders.rows}
                        count={d.stats.orders ?? d.orders.rows.length}
                        filter={orderFilter}
                        onFilter={setOrderFilter}
                        timeZone={d.timezone}
                        now={now}
                    />
                ) : (
                    <Failed what="Orders" />
                );
            case "bk":
                return d.bookings ? (
                    <BookingsTab bookings={d.bookings} now={now} />
                ) : (
                    <Failed what="Bookings" />
                );
            case "pk":
                return packs.tab;
            case "sub":
                return d.subscriptions ? (
                    <SubscriptionsTab
                        rows={d.subscriptions.rows}
                        kind={kind}
                        timeZone={d.timezone}
                        now={now}
                    />
                ) : (
                    <Failed
                        what={
                            kind === "bookings" ? "Membership" : "Subscriptions"
                        }
                    />
                );
            case "inv":
                return d.invoices ? (
                    <InvoicesTab
                        rows={d.invoices.rows}
                        owed={owedLine(d)}
                        kind={kind}
                        timeZone={d.timezone}
                        now={now}
                        payer={canRecordPayment ? name : null}
                    />
                ) : (
                    <Failed what="Invoices" />
                );
            case "rev":
                return reviews && reviews !== "failed" ? (
                    <ReviewsTab
                        reviews={reviews}
                        firstName={first}
                        canReply={canReplyReviews}
                    />
                ) : (
                    <Failed what="Reviews" />
                );
            case "msg":
                return thread && thread !== "failed" ? (
                    <MessagesTab
                        contactId={d.contact.id}
                        thread={thread}
                        firstName={first}
                        timeZone={d.timezone}
                        now={now}
                        canSeeConsents={canSeeConsents}
                        whatsAppOn={whatsAppOn}
                        onAddPhone={canWrite ? more.edit : undefined}
                    />
                ) : (
                    <Failed what="Messages" />
                );
            case "notes":
                return d.notes ? (
                    <Notes
                        contactId={d.contact.id}
                        rows={d.notes.rows}
                        canWrite={canWrite}
                        userId={userId}
                        timeZone={d.timezone}
                        now={now}
                    />
                ) : (
                    <Failed what="Notes" />
                );
            default:
                return null;
        }
    };

    const removed = isRemovedContact(d.contact);
    const router = useRouter();
    const personActs: PersonActs = {
        bookHref: starts.find((x) => x.label === "New booking")?.href ?? null,
        orderHref: starts.find((x) => x.label === "New order")?.href ?? null,
        canPay: canRecordPayment,
        canSubs,
        canCheckIn,
        onMessage: tabs.some((t) => t.key === "msg") ? () => open("msg") : null,
        unread: thread && thread !== "failed" ? thread.unread : 0,
        sellMembership: actions.sub ?? null,
        onSellPack: packs.onSell ?? null,
    };
    // Everything the Overview held — delivery, offers and news, what they
    // usually buy, company and where they came from — in one sheet (VG9-1A).
    const detailsSheet = (
        <QuickLook
            open={details}
            onOpenChange={setDetails}
            title="Details"
            subtitle={name}
            description={`Details of ${name}`}
            wide
        >
            <div>
                <Overview
                    d={d}
                    attention={null}
                    now={now}
                    canStop={canStopOffers(d.consent)}
                    stopping={stopping}
                    canConsent={canConsent}
                    onStop={() => void stop()}
                    onOrders={(f) => {
                        setOrderFilter(f);
                        setDetails(false);
                        open("ord");
                    }}
                    onBookings={() => {
                        setDetails(false);
                        open("bk");
                    }}
                    onSellPack={packs.onSell}
                />
                {overviewExtra}
            </div>
        </QuickLook>
    );

    return (
        <>
            <div className="px-[26px] pt-5">
                <Header
                    sells={
                        crumbsFromList(cameFrom()) ??
                        crumbsSell ??
                        crumbsUnderSell(sells, d)
                    }
                    name={name}
                    initials={initials(name)}
                    badges={headerBadges(d, now)}
                    email={d.contact.email}
                    phone={d.contact.phone}
                    signsIn={
                        d.siteAccount ? signsInLine(d.siteAccount, true) : null
                    }
                    attention={<HeaderAttention state={attention} />}
                    canEdit={canWrite}
                    // Details is for everyone; the rest say why they're off.
                    canMore
                    onEdit={more.edit}
                    menu={[
                        { label: "Details", go: () => setDetails(true) },
                        {
                            label: "Edit details",
                            go: more.edit,
                            ...(canWrite ? {} : { disabled: EDIT_OFF }),
                        },
                        // On a phone New order leaves the four tiles (FD-VG9-1A) for here.
                        ...(d.bookings !== undefined && personActs.orderHref
                            ? [
                                  {
                                      label: "New order",
                                      go: () =>
                                          router.push(
                                              personActs.orderHref ?? "",
                                          ),
                                  },
                              ]
                            : []),
                        ...more.menu,
                    ]}
                    unnamed={
                        !d.contact.firstName?.trim() &&
                        !d.contact.lastName?.trim()
                    }
                    actions={
                        <PersonActions
                            d={d}
                            acts={personActs}
                            removed={removed}
                            onNote={canWrite ? addNote : null}
                        />
                    }
                />
                {dataRequest ? (
                    <RequestBanner
                        request={dataRequest}
                        name={name}
                        onReview={more.removeDetails}
                    />
                ) : null}
                <DuplicateNotice
                    // One message at a time: none while a request is open.
                    // A same email is offered to whoever edits contacts
                    // (DEC-097); a phone pair as before (C2).
                    duplicates={
                        dataRequest
                            ? []
                            : shownDuplicates(duplicates, {
                                  canEdit: canWrite,
                              })
                    }
                    onMerge={more.mergeDuplicate}
                />
                {canWrite &&
                !dataRequest &&
                d.attention?.suggestions?.length ? (
                    <AttentionSuggestions
                        contactId={d.contact.id}
                        suggestions={d.attention.suggestions}
                        choices={d.notes?.allergenChoices ?? []}
                        name={name}
                        sensitiveRoles={sensitiveRoles}
                        timeZone={d.timezone}
                        now={now}
                        canSensitive={canSensitive}
                    />
                ) : null}
            </div>
            <div className="px-[26px] pb-[30px] pt-2">
                <PartialNotice first={first} missing={pageMissing(d)} />
                {!dataRequest && (chip === "all" || chip === "orders") ? (
                    <PossibleMatch
                        matches={d.possibleMatches ?? []}
                        canLink={canWrite}
                        onLink={more.link}
                    />
                ) : null}
                <PersonAll
                    d={d}
                    acts={personActs}
                    visitsOn={visitsOn}
                    canWrite={canWrite}
                    removed={removed}
                    noteRef={noteRef}
                    now={now}
                    tabs={tabs}
                    chip={chip}
                    onChip={go}
                    onSeeAll={open}
                    chipPanel={
                        chip === "lead" ||
                        chip === "enq" ||
                        chip === "crs" ||
                        chip === "rev" ? (
                            <>
                                {actions[chip] ? (
                                    <div className="mb-3 flex flex-wrap justify-end gap-2">
                                        {actions[chip]}
                                    </div>
                                ) : null}
                                {panel(chip)}
                            </>
                        ) : null
                    }
                    attention={
                        d.attention !== undefined ? (
                            <AttentionCard
                                state={attention}
                                canWrite={canWrite}
                                userId={userId}
                                timeZone={d.timezone}
                                now={now}
                            />
                        ) : null
                    }
                />
            </div>

            {/* An old tab's full list (orders, bookings, packs, the
                membership, invoices, notes) and the Messages thread, in a
                side sheet over the page (DEC-316). */}
            <QuickLook
                open={sheet !== null}
                onOpenChange={(o) => {
                    if (!o) open(null);
                }}
                title={tabs.find((t) => t.key === sheet)?.label ?? ""}
                subtitle={name}
                description={`${tabs.find((t) => t.key === sheet)?.label ?? ""} of ${name}`}
                wide
            >
                {sheet ? (
                    <div id={`panel-${sheet}`}>
                        {actions[sheet] ? (
                            <div className="mb-3 flex flex-wrap justify-end gap-2">
                                {actions[sheet]}
                            </div>
                        ) : null}
                        {panel(sheet)}
                    </div>
                ) : null}
            </QuickLook>
            {detailsSheet}
            {more.dialogs}
            {packs.dialogs}
            {canWrite ? (
                <AttentionEditor
                    state={attention}
                    contactId={d.contact.id}
                    choices={d.notes?.allergenChoices ?? []}
                    canSensitive={canSensitive}
                />
            ) : null}
        </>
    );
}

/**
 * The crumbs follow the list the person was opened from (DEC-264):
 * Customers › name from Customers, Contacts › name from Contacts; null
 * when they came from elsewhere, and the page's own rule decides.
 */
function crumbsFromList(from: string | null): boolean | null {
    if (from === "/commerce/customers") return true;
    if (from === "/contacts") return false;
    return null;
}
