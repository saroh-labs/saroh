"use client";

import { IntentLink } from "@saroh/ui/intent-link";
import { cn } from "@saroh/ui/lib/utils";
import { SectionList } from "@saroh/ui/section-list";
import { ArrowUpRight } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { PageContainer } from "@/components/shared/page/page-container";
import { allRows } from "@/lib/emails/list";
import { useEmailList } from "@/lib/emails/use-emails";

import { EmailsHeader } from "./emails-header";

/** The rows' look: Website's section list (`site-frame.tsx`). */
const ROW =
    "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors duration-fast ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-11";
const OFF =
    "font-medium text-muted-foreground hover:bg-muted hover:text-foreground active:bg-accent-active";
const ON = "bg-muted font-semibold text-foreground";

type SectionId = "overview" | "list" | "look" | "sender";

interface Section {
    id: SectionId | "service";
    label: string;
    href: string;
    /** Opens outside the Emails area. */
    leaves?: boolean;
}

/** The area's map (DEC-303): Overview on its own, then the two groups. */
const GROUPS: { label: string | null; sections: Section[] }[] = [
    {
        label: null,
        sections: [
            { id: "overview", label: "Overview", href: "/emails/overview" },
        ],
    },
    {
        label: "Emails",
        sections: [
            { id: "list", label: "Emails to customers", href: "/emails" },
            { id: "look", label: "Look and colours", href: "/emails/look" },
        ],
    },
    {
        label: "Sending",
        sections: [
            { id: "sender", label: "From and replies", href: "/emails/sender" },
            {
                id: "service",
                label: "Email service",
                href: "/emails/sender#email-service",
            },
        ],
    },
];

/** Which section the address is; one email (`/emails/<key>`) is the list's. */
export function sectionOf(pathname: string): SectionId {
    if (pathname.startsWith("/emails/overview")) return "overview";
    if (pathname.startsWith("/emails/look")) return "look";
    if (pathname.startsWith("/emails/sender")) return "sender";
    return "list";
}

/**
 * The Emails area's frame (DEC-303, built like the Website area's): the
 * header, the desk's 220px section list and the content; on a phone the
 * sections are one row of pills (Overview · Emails · Look · Sending) under the
 * header. Drawn at once; the header's facts and the list's count come with
 * their reads.
 */
export function EmailsFrame({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    const here = sectionOf(pathname);
    const list = useEmailList();
    const count = list.data ? allRows(list.data.groups).length : null;

    return (
        <PageContainer width="full">
            {/* PageHeader's own mb-8 is the gap under the header. */}
            <div className="flex flex-col">
                <EmailsHeader />
                <div className="grid min-w-0 gap-5 min-[760px]:grid-cols-[220px_minmax(0,1fr)] min-[760px]:gap-8">
                    <nav
                        aria-label="Emails"
                        className="hidden min-w-0 min-[760px]:block"
                    >
                        <div className="sticky top-[77px] flex flex-col gap-4">
                            {GROUPS.map((g) => (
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
                                                {s.id === "list" &&
                                                count !== null ? (
                                                    <span className="text-xs tabular-nums text-muted-foreground">
                                                        {count}
                                                    </span>
                                                ) : null}
                                                {s.leaves ? (
                                                    <ArrowUpRight
                                                        aria-hidden
                                                        className="size-3.5 shrink-0"
                                                    />
                                                ) : null}
                                            </IntentLink>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    </nav>
                    <div className="flex min-w-0 flex-col gap-5">
                        <div className="min-[760px]:hidden">
                            <SectionList<SectionId>
                                label="Emails sections"
                                value={here}
                                items={[
                                    {
                                        value: "overview",
                                        label: "Overview",
                                        href: "/emails/overview",
                                    },
                                    {
                                        value: "list",
                                        label:
                                            count === null
                                                ? "Emails"
                                                : `Emails ${count}`,
                                        href: "/emails",
                                    },
                                    {
                                        value: "look",
                                        label: "Look",
                                        href: "/emails/look",
                                    },
                                    {
                                        value: "sender",
                                        label: "Sending",
                                        href: "/emails/sender",
                                    },
                                ]}
                            />
                        </div>
                        {children}
                    </div>
                </div>
            </div>
        </PageContainer>
    );
}
