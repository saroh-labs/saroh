"use client";

import type { SiteLookId } from "@saroh/block-contract";
import { cn } from "@saroh/ui/lib/utils";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { useId, useState } from "react";

import { BlockThumbnail } from "@/components/sites/blocks/block-thumbnail";
import { LazyThumb } from "@/components/sites/editor/layout-picker";
import { BrandPicker, PickerHeader } from "./brand-picker";

/** One choice: its id (`null` is the look's own, stored as nothing). */
export interface BrandChoice<T extends string> {
    id: T | null;
    label: string;
    recommended?: boolean;
    /**
     * The picture: a component drawn with sample words. None draws a plain
     * card, for a choice with nothing to draw from sample words.
     */
    picture?: ReactNode;
}

/**
 * A row of pictured choices for a site-wide part (U9: header, footer, the
 * customer account, its sign-in), as the layout picker draws a section's
 * (U8): each drawn by its real component in the site's colours and look,
 * loaded as it nears the screen. The choice in force says so
 * (`aria-pressed`).
 */
export function BrandChoiceCards<T extends string>({
    heading,
    name,
    value,
    choices,
    onPick,
    variables,
    look,
    height = 72,
}: {
    heading: string;
    /** `data-brand-choices`, for tests and e2e. */
    name: string;
    value: T | null;
    choices: BrandChoice<T>[];
    onPick: (id: T | null) => void;
    variables?: Record<string, string>;
    look?: SiteLookId;
    height?: number;
}) {
    const headingId = useId();
    return (
        <div
            role="group"
            aria-labelledby={headingId}
            data-brand-choices={name}
            className="grid min-w-0 gap-1.5"
        >
            <p id={headingId} className="text-sm font-semibold">
                {heading}
            </p>
            <ul className="grid grid-cols-2 gap-2">
                {choices.map((c) => {
                    const on = c.id === value;
                    return (
                        <li key={c.id ?? "own"} className="min-w-0">
                            <button
                                type="button"
                                data-brand-choice={c.id ?? "own"}
                                aria-pressed={on}
                                onClick={() => onPick(c.id)}
                                className={cn(
                                    "grid min-h-11 w-full gap-1.5 rounded-lg border p-1.5 text-left transition-colors duration-fast hover:border-border-strong hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:bg-accent-active",
                                    on
                                        ? "border-foreground ring-1 ring-foreground"
                                        : "border-border",
                                )}
                            >
                                {c.picture ? (
                                    <LazyThumb height={height}>
                                        <BlockThumbnail
                                            variables={variables}
                                            look={look}
                                            height={height}
                                        >
                                            {c.picture}
                                        </BlockThumbnail>
                                    </LazyThumb>
                                ) : (
                                    <span
                                        aria-hidden="true"
                                        className="block w-full rounded-md border border-dashed bg-muted/40"
                                        style={{ height }}
                                    />
                                )}
                                <span className="flex flex-wrap items-baseline justify-between gap-x-2 px-1 pb-0.5 text-sm font-medium">
                                    {c.label}
                                    {c.recommended ? (
                                        <span className="text-xs font-semibold text-muted-foreground">
                                            Recommended
                                        </span>
                                    ) : null}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

/**
 * A Brand row that opens its choices beside the rail on a desk; in the
 * phone's Brand sheet, the choices themselves (`BrandPicker`), as
 * "Buttons and shapes" does.
 */
export function BrandRow({
    title,
    line,
    name,
    children,
}: {
    title: string;
    /** What is in force, in a few words. */
    line: string;
    /** `data-brand-row`, for tests and e2e. */
    name: string;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    return (
        <section className="space-y-1" data-brand-row={name}>
            <BrandPicker
                open={open}
                onOpenChange={setOpen}
                title={title}
                className="w-[380px] max-w-[calc(100vw-24px)]"
                header={
                    <PickerHeader
                        title={title}
                        onClose={() => setOpen(false)}
                    />
                }
                trigger={
                    <button
                        type="button"
                        aria-haspopup="dialog"
                        aria-expanded={open}
                        data-brand-row-open={name}
                        className={cn(
                            "flex min-h-11 w-full items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 text-left transition-colors duration-fast hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            open && "border-foreground ring-1 ring-foreground",
                        )}
                    >
                        <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold">
                                {title}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                {line}
                            </span>
                        </span>
                        <ChevronRight
                            aria-hidden
                            className="size-4 shrink-0 text-muted-foreground"
                        />
                    </button>
                }
            >
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
                    {children}
                </div>
            </BrandPicker>
        </section>
    );
}
