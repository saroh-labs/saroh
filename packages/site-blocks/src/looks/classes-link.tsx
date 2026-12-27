"use client";

import type { ComponentProps, ReactNode } from "react";
import { createContext, useContext } from "react";

import { useInPageTargetShown } from "../site-header-menu";
import { SiteLink } from "../site-link";

/** Where a gym look's links to its classes go; null: nowhere, so no link. */
interface ClassesHrefs {
    /** The page's own week, else the timetable page, else booking. */
    classes: string | null;
    /** The page with the whole week. */
    page: string | null;
    /** The page's own week, as a button of the merchant's may name it. */
    anchor: string | null;
    /** A page a visitor can follow links from, not the editor's canvas. */
    live: boolean;
}

/** The editor draws a section alone: its links as the live site has them. */
const HrefsContext = createContext<ClassesHrefs>({
    classes: "#timetable",
    page: "/timetable",
    anchor: null,
    live: false,
});

export const useClassesHrefs = () => useContext(HrefsContext);

/**
 * What the looks' links to the classes go to on a live page. The page's own
 * week, `anchor`, holds only while it draws something: a week with no
 * classes leaves its section empty once read, and the links then go
 * `elsewhere`.
 */
export function ClassesScope({
    anchor,
    elsewhere,
    page,
    children,
}: {
    anchor: string | null;
    elsewhere: string | null;
    page: string | null;
    children: ReactNode;
}) {
    const shown = useInPageTargetShown(anchor);
    return (
        <HrefsContext.Provider
            value={{
                classes: shown ? `#${anchor}` : elsewhere,
                page,
                anchor,
                live: true,
            }}
        >
            {children}
        </HrefsContext.Provider>
    );
}

/** A tile to the classes; the same tile, not a link, with nowhere to go. */
export function ClassesTile({
    className,
    children,
}: {
    className: string;
    children: ReactNode;
}) {
    const { classes } = useClassesHrefs();
    return classes ? (
        <SiteLink href={classes} className={className}>
            {children}
        </SiteLink>
    ) : (
        <div className={className} style={{ cursor: "default" }}>
            {children}
        </div>
    );
}

/**
 * A merchant's own button in a look's opening: one that jumps to the page's
 * week goes where the classes are, and is left out when that is nowhere. One
 * that jumps to a section showing nothing (no plan on sale yet) is left out
 * too, as the header leaves its entry out.
 */
export function HeroLink({
    href,
    ...props
}: ComponentProps<"a"> & { href: string }) {
    const { classes, anchor, live } = useClassesHrefs();
    const target = href.startsWith("#") ? href.slice(1) : null;
    const shown = useInPageTargetShown(target);
    const week = href === "#timetable" || href === `#${anchor}`;
    const to = week ? classes : target && live && !shown ? null : href;
    return to ? <SiteLink href={to} {...props} /> : null;
}
