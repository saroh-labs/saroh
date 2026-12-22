"use client";

import { Button } from "@saroh/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@saroh/ui/dropdown-menu";
import { IntentLink } from "@saroh/ui/intent-link";
import { cn } from "@saroh/ui/lib/utils";
import { PageHeader } from "@saroh/ui/page-header";
import { Globe, MoreHorizontal } from "lucide-react";

import { StatusBadge } from "@/components/shared/lists/status-badge";
import type { MoreItem } from "@/lib/customer-workspace/more-menu";
import type { Chip, ChipKey } from "@/lib/customer-workspace/person-chips";
import type { Tag } from "@/lib/customer-workspace/view";
import { phoneLabel } from "@/lib/organizations/business-phone";
import { Chip as UiChip } from "@saroh/ui/chip";
import { Tip } from "@saroh/ui/tooltip";
/** A menu row: the design's 8px by 10px, 7px corners. */
const MENU_ITEM =
    "cursor-pointer items-start rounded-[7px] px-2.5 py-2 text-[13px] active:bg-accent-active data-[disabled]:cursor-not-allowed data-[disabled]:opacity-100";

/** Why a role reads but can't act, in the design's words. */
export const EDIT_OFF =
    "Your role can't edit customers. An owner can give you access in Team.";
export const MORE_OFF = "Merging and removing need permission from an owner.";

/**
 * The person's page header (DEC-316, FD-VG9-1A-Header): where they sit
 * ("Customers › Ananya Rao"), then who they are: initials, name, the badges
 * by it ("Member · Monthly", "Since May") with Needs attention's tags, and
 * how to reach them (a tap on the phone number calls). Top right, the
 * page's actions (Check in first and filled) and ⋯ More, which holds
 * Details, Edit details, merge and remove, each on its own permission. On
 * a phone the actions are a row of tiles under the name and More sits on
 * the crumbs' line. A role that only reads is told so.
 */
export function Header({
    sells,
    name,
    initials,
    badges,
    email,
    phone,
    signsIn,
    attention,
    canEdit,
    canMore = canEdit,
    onEdit,
    menu,
    actions = null,
    unnamed = false,
}: {
    /** The crumbs say Sell › Customers; otherwise Contacts. */
    sells: boolean;
    name: string;
    initials: string;
    /** "Member · Monthly", "Paused", "Since May" (`headerBadges`). */
    badges: Tag[];
    email: string;
    phone: string | null;
    /** "Signs in on your website as ‹email›" (A4); null when they don't. */
    signsIn?: string | null;
    /** Needs attention's tags, beside the name (C5). */
    attention?: React.ReactNode;
    canEdit: boolean;
    /** More opens (edit, or merge on its own permission); `canEdit` by default. */
    canMore?: boolean;
    onEdit: () => void;
    /** What More holds; empty hides it. */
    menu: MoreItem[];
    /** The page's actions (`PersonActions`), before More. */
    actions?: React.ReactNode;
    /**
     * No name was given (DEC-276): the heading says "No name" in body
     * size, and the email under it says who, never a three-line address.
     */
    unnamed?: boolean;
}) {
    const title = unnamed ? "No name" : name;
    const more = menu.length ? (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Tip label={canMore ? "More actions" : MORE_OFF}>
                    <Button
                        size="icon"
                        variant="ghost"
                        className="data-[state=open]:bg-accent"
                        disabled={!canMore}
                        aria-label="More actions"
                    >
                        <MoreHorizontal aria-hidden className="size-4" />
                    </Button>
                </Tip>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[220px] p-[5px]">
                {menu.map((m) => (
                    <MenuRow key={m.label} item={m} />
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    ) : null;
    const reach = [
        phone?.trim() ? (
            <a
                key="phone"
                href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                className="text-foreground/75 underline-offset-4 transition-colors duration-fast hover:underline"
            >
                {phoneLabel(phone)}
            </a>
        ) : null,
        email ? (
            // A long address wraps on a phone, whole, rather than pushing
            // the page sideways.
            <a
                key="email"
                href={`mailto:${email}`}
                className="min-w-0 max-w-full text-foreground/75 underline-offset-4 transition-colors duration-fast [overflow-wrap:anywhere] hover:underline"
            >
                {email}
            </a>
        ) : null,
    ].filter(Boolean);
    return (
        <div className="relative">
            <PageHeader
                holdsData
                className="mb-3.5"
                breadcrumb={
                    sells
                        ? [
                              <IntentLink
                                  data-ph-unmask=""
                                  key="list"
                                  href="/commerce/customers"
                              >
                                  Customers
                              </IntentLink>,
                              title,
                          ]
                        : [
                              <IntentLink
                                  data-ph-unmask=""
                                  key="list"
                                  href="/contacts"
                              >
                                  Contacts
                              </IntentLink>,
                              title,
                          ]
                }
                lead={
                    <div
                        aria-hidden
                        className="flex size-[52px] items-center justify-center rounded-full bg-muted font-display text-[18px] font-semibold text-foreground"
                    >
                        {initials}
                    </div>
                }
                // A long name wraps, however unbroken, and the badges beside
                // it wrap under it — never off-screen.
                title={
                    unnamed ? (
                        <span
                            data-ph-unmask=""
                            className="text-[15px] font-semibold text-muted-foreground"
                        >
                            No name
                            {/* In place: Edit details' sheet, whose first
                                field is the name. */}
                            {canEdit ? (
                                <Button
                                    variant="link"
                                    size="inline"
                                    type="button"
                                    onClick={onEdit}
                                    className="ml-2.5"
                                >
                                    Add name
                                </Button>
                            ) : null}
                        </span>
                    ) : (
                        name
                    )
                }
                badge={
                    badges.length || attention ? (
                        <>
                            {badges.map((b) => (
                                <span
                                    key={b.label}
                                    title={b.title}
                                    className="inline-flex"
                                >
                                    {/* Member, Returning, Since May: words
                                        from a closed set and a month. */}
                                    <StatusBadge
                                        tone={b.tone}
                                        data-ph-unmask=""
                                    >
                                        {b.label}
                                    </StatusBadge>
                                </span>
                            ))}
                            {attention}
                        </>
                    ) : undefined
                }
                description={
                    // Phone and email are part of the person: whoever reads
                    // the customer (`contact:read`) sees them (matrix §3).
                    <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px]">
                        {reach.length ? (
                            reach.flatMap((r, i) =>
                                i
                                    ? [
                                          <span key={i} aria-hidden>
                                              ·
                                          </span>,
                                          r,
                                      ]
                                    : [r],
                            )
                        ) : (
                            <span
                                data-ph-unmask=""
                                className="text-foreground/75"
                            >
                                No phone or email
                            </span>
                        )}
                        {/* The address is said once: when they sign in with
                            the email already shown, only the fact is. */}
                        {signsIn ? (
                            <span className="ml-2 flex min-w-0 items-center gap-1.5 text-muted-foreground">
                                <Globe
                                    aria-hidden
                                    className="size-[13px] shrink-0"
                                />
                                {email && signsIn.endsWith(` as ${email}`)
                                    ? signsIn.slice(0, -` as ${email}`.length)
                                    : signsIn}
                            </span>
                        ) : null}
                    </div>
                }
                actions={
                    <>
                        {actions}
                        {more ? (
                            // On a phone, on the crumbs' line (top right).
                            <span className="absolute right-0 top-0 sm:static">
                                {more}
                            </span>
                        ) : null}
                    </>
                }
            />
            {!canEdit ? (
                <p
                    data-ph-unmask=""
                    className="-mt-1.5 mb-3 text-[12px] text-muted-foreground"
                >
                    Your role can see this customer but not edit them.
                </p>
            ) : null}
        </div>
    );
}

/**
 * One of More's rows. One that is off stays in the menu with its reason under
 * the label (C14), so a merchant sees why rather than hunting for it.
 */
function MenuRow({ item }: { item: MoreItem }) {
    return (
        <DropdownMenuItem
            onSelect={item.go}
            disabled={item.disabled !== undefined}
            className={cn(
                MENU_ITEM,
                item.danger && !item.disabled
                    ? "text-destructive-subtle-foreground focus:bg-destructive-subtle focus:text-destructive-subtle-foreground active:bg-destructive-subtle"
                    : "focus:bg-muted",
                item.disabled && "text-muted-foreground",
            )}
        >
            <span className="min-w-0">
                <span className="block">{item.label}</span>
                {item.disabled ? (
                    <span className="mt-0.5 block text-pretty text-[11.5px] leading-[1.4] text-muted-foreground">
                        {item.disabled}
                    </span>
                ) : null}
            </span>
        </DropdownMenuItem>
    );
}

/**
 * The filter chips over the one feed (FD-VG9-2A-Feed): a radio group that
 * scrolls sideways on a phone rather than wrapping. Each says how many rows
 * sit behind it.
 */
export function Chips({
    chips,
    value,
    onChange,
}: {
    chips: Chip[];
    value: ChipKey;
    onChange: (key: ChipKey) => void;
}) {
    return (
        <div
            role="radiogroup"
            aria-label="Show"
            className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
        >
            {chips.map((c) => (
                <UiChip
                    key={c.key}
                    on={c.key === value}
                    onClick={() => onChange(c.key)}
                    data-ph-unmask=""
                >
                    {c.label}
                    {c.count ? (
                        <span className="font-normal opacity-75">
                            {c.count}
                        </span>
                    ) : null}
                </UiChip>
            ))}
        </div>
    );
}
