"use client";

import { IntentLink } from "@saroh/ui/intent-link";
import { cn } from "@saroh/ui/lib/utils";
import { PageHeader } from "@saroh/ui/page-header";
import { SectionList } from "@saroh/ui/section-list";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { PageContainer } from "@/components/shared/page/page-container";
import { useMessagesChannels } from "@/lib/messages/use-channels";

import { messagesSectionOf, visibleGroups } from "./sections";

/** The rows' look: Emails' and Website's section list. */
const ROW =
    "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors duration-fast ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-11";
const OFF =
    "font-medium text-muted-foreground hover:bg-muted hover:text-foreground active:bg-accent-active";
const ON = "bg-muted font-semibold text-foreground";

/**
 * The Messages area's frame (DEC-306, built like Emails'): the header, the
 * desk's 220px section list and the content; on a phone the groups are one
 * row of pills (Inbox · Send · Channels · Settings) under the header, and
 * a group with several pages (Send, Channels, Settings) a second row
 * naming them, the open one marked, so every page is one tap away.
 */
export function MessagesFrame({ children }: { children: ReactNode }) {
    const here = messagesSectionOf(usePathname());
    // Website chat only once the read says it is released (never flashes in).
    const groups = visibleGroups(!!useMessagesChannels().data?.webchat);
    const group =
        groups.find((g) => g.sections.some((s) => s.id === here)) ?? groups[0];
    // The phone's pills: one per group, landing on its first section.
    const pills = groups.map((g) => ({
        value: g.sections[0].id,
        label: g.label ?? g.sections[0].label,
        href: g.sections[0].href,
    }));

    return (
        <PageContainer width="full">
            <div className="flex flex-col">
                <PageHeader
                    title="Messages"
                    description="Your customers' messages on WhatsApp, in one inbox your team shares."
                />
                <div className="grid min-w-0 gap-5 min-[760px]:grid-cols-[220px_minmax(0,1fr)] min-[760px]:gap-8">
                    <nav
                        aria-label="Messages"
                        className="hidden min-w-0 min-[760px]:block"
                    >
                        <div className="sticky top-[77px] flex flex-col gap-4">
                            {groups.map((g) => (
                                <div
                                    key={g.label ?? "top"}
                                    className="flex flex-col gap-0.5"
                                >
                                    {g.label ? (
                                        <p className="label px-3 pb-1">
                                            {g.label}
                                        </p>
                                    ) : null}
                                    {g.sections.map((s) => {
                                        const on = s.id === here;
                                        return (
                                            <IntentLink
                                                key={s.id}
                                                href={s.href}
                                                aria-current={
                                                    on ? "page" : undefined
                                                }
                                                className={cn(
                                                    ROW,
                                                    on ? ON : OFF,
                                                )}
                                            >
                                                <span className="min-w-0 flex-1">
                                                    {s.label}
                                                </span>
                                            </IntentLink>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    </nav>
                    <div className="flex min-w-0 flex-col gap-5">
                        <div className="flex flex-col gap-2 min-[760px]:hidden">
                            <SectionList<string>
                                label="Messages sections"
                                value={group.sections[0].id}
                                items={pills}
                            />
                            {group.sections.length > 1 ? (
                                <SectionList<string>
                                    label={`${group.label ?? "Messages"} pages`}
                                    idPrefix="messages-page"
                                    value={here}
                                    items={group.sections.map((s) => ({
                                        value: s.id,
                                        label: s.label,
                                        href: s.href,
                                    }))}
                                />
                            ) : null}
                        </div>
                        {children}
                    </div>
                </div>
            </div>
        </PageContainer>
    );
}
