"use client";

import { lookFrame } from "@saroh/block-contract";

import type {
    BlockVariant,
    SectionType,
    SiteLookId,
} from "@saroh/block-contract";
import { BlockFixturePreview } from "@saroh/site-blocks";
import { cn } from "@saroh/ui/lib/utils";
import { ScrollX } from "@saroh/ui/scroll-x";
import type { KeyboardEvent, ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";

import { BlockThumbnail } from "@/components/sites/blocks/block-thumbnail";
import { DrawOrElse } from "@/components/sites/templates/template-page";

import { layoutGroups, needWords, unmetNeed } from "./layout-choices";

const STEP: Record<string, number> = {
    ArrowLeft: -1,
    ArrowUp: -1,
    ArrowRight: 1,
    ArrowDown: 1,
};

export interface LayoutPickerProps {
    type: SectionType;
    /** The layout the section wears now; absent at add time, nothing chosen. */
    value?: string;
    onPick: (variant: string) => void;
    /** The section's content, so a layout can say what it still needs. */
    content?: unknown;
    /**
     * A picked layout needs a field that is empty ("Needs a photo"): open
     * that field instead of saving a section that can't be drawn. Absent,
     * the layout is picked as any other (at add time, from the example).
     */
    onNeed?: (need: string) => void;
    /** This merchant's `--site-*` variables and look, so thumbnails wear them. */
    variables?: Record<string, string>;
    look?: SiteLookId;
    /** The phone: one row that scrolls sideways. */
    strip?: boolean;
    /** Each card says when to reach for it (the add dialog's roomy grid). */
    describe?: boolean;
    /** The group's heading; "Layout" everywhere it is a section's. */
    heading?: ReactNode;
    /** Named for a screen reader only, where a title above says it already. */
    headingHidden?: boolean;
    disabled?: boolean;
    /** The thumbnails' height in px. */
    thumbHeight?: number;
}

/**
 * One layout picker (U8, KTD-3), the same at add time, in the inspector's
 * Style tab, on the phone's section sheet and in the legacy inspector.
 *
 * Each layout is drawn by its real block against its catalogue example,
 * in the site's palette and look, as the page would draw it; the
 * pictures load as they scroll into view. The recommended layouts lead,
 * marked so, and the others sit under "More layouts".
 *
 * Buttons, not a radio group: the arrows only move between layouts and
 * Enter picks, because at add time a pick inserts the block. The chosen
 * layout says so (`aria-pressed`) and holds the one tab stop.
 */
export function LayoutPicker({
    type,
    value,
    onPick,
    content,
    onNeed,
    variables,
    look,
    strip = false,
    describe = false,
    heading = "Layout",
    headingHidden = false,
    disabled = false,
    thumbHeight,
}: LayoutPickerProps) {
    const headingId = useId();
    const { recommended, more } = layoutGroups(type);
    const all = [...recommended, ...more];
    const refs = useRef(new Map<string, HTMLButtonElement>());
    const [focused, setFocused] = useState<string | null>(null);
    const stop =
        all.find((v) => v.id === focused) ??
        all.find((v) => v.id === value) ??
        all[0];

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        const at = all.findIndex((v) => v.id === stop.id);
        const to =
            e.key === "Home"
                ? 0
                : e.key === "End"
                  ? all.length - 1
                  : e.key in STEP
                    ? (at + STEP[e.key] + all.length) % all.length
                    : null;
        if (to === null) return;
        e.preventDefault();
        const next = all[to];
        setFocused(next.id);
        refs.current.get(next.id)?.focus();
    };

    const height = thumbHeight ?? (strip ? 84 : describe ? 168 : 96);

    const pick = (id: string) => {
        const need = onNeed ? unmetNeed(type, id, content) : undefined;
        if (need && onNeed) onNeed(need);
        else onPick(id);
    };

    const card = (v: BlockVariant) => {
        const need =
            content === undefined ? undefined : unmetNeed(type, v.id, content);
        const on = v.id === value;
        return (
            <li key={v.id} className={cn("min-w-0", strip && "w-40 shrink-0")}>
                <button
                    ref={(el) => {
                        if (el) refs.current.set(v.id, el);
                        else refs.current.delete(v.id);
                    }}
                    type="button"
                    data-layout-choice={v.id}
                    data-recommended={v.recommended ? "" : undefined}
                    aria-pressed={value === undefined ? undefined : on}
                    aria-describedby={
                        need ? `${headingId}-${v.id}-need` : undefined
                    }
                    tabIndex={v.id === stop.id ? 0 : -1}
                    disabled={disabled}
                    onFocus={() => setFocused(v.id)}
                    onClick={() => pick(v.id)}
                    className={cn(
                        "grid min-h-11 w-full gap-1.5 rounded-lg border p-1.5 text-left transition-colors duration-fast hover:border-border-strong hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:bg-accent-active disabled:cursor-not-allowed",
                        on
                            ? "border-foreground ring-1 ring-foreground"
                            : "border-border",
                    )}
                >
                    <LazyThumb height={height}>
                        <BlockThumbnail
                            variables={variables}
                            look={look}
                            height={height}
                        >
                            {/* Their words over the example; content the picture
                                can't draw falls back to the example alone. */}
                            <DrawOrElse
                                key={v.id}
                                fallback={
                                    <BlockFixturePreview
                                        type={type}
                                        variant={v.id}
                                        look={lookFrame(look)}
                                    />
                                }
                            >
                                <BlockFixturePreview
                                    type={type}
                                    variant={v.id}
                                    look={lookFrame(look)}
                                    own={content}
                                />
                            </DrawOrElse>
                        </BlockThumbnail>
                    </LazyThumb>
                    <span className="grid gap-0.5 px-1 pb-0.5">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-medium">
                            {v.label}
                            {v.recommended ? (
                                <span className="text-xs font-semibold text-muted-foreground">
                                    Recommended
                                </span>
                            ) : null}
                        </span>
                        {need ? (
                            <span
                                id={`${headingId}-${v.id}-need`}
                                className="text-xs text-muted-foreground"
                            >
                                {needWords(need)}
                            </span>
                        ) : null}
                        {describe ? (
                            <span className="text-sm text-muted-foreground">
                                {v.description}
                            </span>
                        ) : null}
                    </span>
                </button>
            </li>
        );
    };

    const list = (variants: BlockVariant[], label?: string) =>
        variants.length === 0 ? null : (
            <div className="grid min-w-0 gap-1.5">
                {label ? (
                    <p className="text-xs font-semibold text-muted-foreground">
                        {label}
                    </p>
                ) : null}
                <ul
                    className={cn(
                        strip
                            ? "flex gap-2"
                            : describe
                              ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                              : "grid grid-cols-2 gap-2",
                    )}
                >
                    {variants.map(card)}
                </ul>
            </div>
        );

    const body = (
        <>
            {list(recommended)}
            {list(more, recommended.length > 0 ? "More layouts" : undefined)}
        </>
    );

    const chosen = all.find((v) => v.id === value);
    return (
        <div
            role="group"
            aria-labelledby={headingId}
            data-layout-picker={type}
            className="grid min-w-0 gap-2"
            onKeyDown={onKeyDown}
        >
            <p
                id={headingId}
                className={cn(
                    "text-sm font-semibold",
                    headingHidden && "sr-only",
                )}
            >
                {heading}
            </p>
            {strip ? (
                <ScrollX
                    bare
                    label="Layouts"
                    current='[aria-pressed="true"]'
                    revealKey={value}
                >
                    <div className="flex w-max gap-2 pb-1">{body}</div>
                </ScrollX>
            ) : (
                body
            )}
            {chosen && !describe ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                    {chosen.description}
                </p>
            ) : null}
        </div>
    );
}

/**
 * The picture once it nears the screen: each is a frame drawing a whole
 * block, and a block with five layouts would otherwise draw five at once.
 * Where the browser has no IntersectionObserver it draws straight away.
 */
export function LazyThumb({
    height,
    children,
}: {
    height: number;
    children: ReactNode;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [near, setNear] = useState(
        () => typeof IntersectionObserver === "undefined",
    );
    useEffect(() => {
        const el = ref.current;
        if (near || !el) return;
        const io = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) {
                    setNear(true);
                    io.disconnect();
                }
            },
            { rootMargin: "200px" },
        );
        io.observe(el);
        return () => io.disconnect();
    }, [near]);
    return near ? (
        <>{children}</>
    ) : (
        <div
            ref={ref}
            aria-hidden="true"
            data-thumb-waiting=""
            className="w-full rounded-md border bg-muted/40"
            style={{ height }}
        />
    );
}
