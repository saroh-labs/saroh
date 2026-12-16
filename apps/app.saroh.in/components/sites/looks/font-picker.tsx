"use client";

import type {
    GoogleFontCategory,
    GoogleFontEntry,
    SiteFontFiles,
} from "@saroh/block-contract";
import {
    GOOGLE_FONT_CATEGORIES,
    googleFontFallback,
    loadGoogleFonts,
    registerFontFamilies,
} from "@saroh/block-contract";
import { Button } from "@saroh/ui/button";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@saroh/ui/command";
import { noMatchLine } from "@saroh/ui/lib/state-copy";
import { cn } from "@saroh/ui/lib/utils";
import { Check, ChevronDown } from "lucide-react";
import { useContext, useEffect, useMemo, useRef, useState } from "react";

import { BrandInline, BrandPicker, PickerFoot } from "./brand-picker";

/** What the font picker's preview asks the API for (`prepareSiteFont`). */
export type PrepareFont = (
    family: string,
) => Promise<{ ready: boolean; files: SiteFontFiles | null } | null>;

const CATEGORY_NAMES: Record<GoogleFontCategory, string> = {
    serif: "Serif",
    "sans-serif": "Sans",
    display: "Display",
    handwriting: "Handwriting",
    monospace: "Mono",
};

/** A search shows this many families; more come by typing. */
const SHOWN = 60;

/** How often, and how many times, a font being prepared is asked for again. */
const PREPARE_RETRY_MS = 2_000;
const PREPARE_TRIES = 10;

/** Said in place of "being prepared" once the last try found it not ready. */
export const FONT_NOT_READY = "Not ready yet. Try again later";

/** The families already loaded into this page for a preview. */
const previewed = new Set<string>();

/**
 * A family's files from Saroh's storage, added to this page so its row and
 * the canvas can set it. Never from Google: the API fetched them (DEC-295).
 */
function addPreviewFaces(files: SiteFontFiles): void {
    if (previewed.has(files.family) || typeof FontFace === "undefined") return;
    previewed.add(files.family);
    for (const face of files.faces) {
        const font = new FontFace(
            files.family,
            `url("${face.url}") format("woff2")`,
            {
                weight: String(face.weight),
                style: face.style,
                unicodeRange: face.unicodeRange,
                display: "swap",
            },
        );
        document.fonts.add(font);
        font.load().catch(() => undefined);
    }
}

/**
 * Any free Google Font for one role (DEC-295): the families of the site's
 * font pairs on top, then the whole catalogue, most used first, with a
 * search and a category filter. ↑ ↓ move, Enter chooses, Esc closes.
 *
 * The catalogue loads only when the picker opens. The highlighted family's
 * files are asked for (and mirrored by the API if they aren't yet), then
 * its row is set in it; a family still being fetched says so.
 */
export function FontPicker({
    label,
    value,
    presets,
    onChoose,
    prepare,
}: {
    /** The role: "Headings", "Body". */
    label: string;
    /** The family chosen for the role, or undefined for the pair's own. */
    value: string | undefined;
    /** The site's font pairs' families for this role, on top. */
    presets: readonly string[];
    /** Take a family; null goes back to the font pair's. */
    onChoose: (family: string | null) => void;
    prepare: PrepareFont;
}) {
    const [open, setOpen] = useState(false);
    // A phone's Brand sheet draws the list in place: it is always showing.
    const showing = useContext(BrandInline) || open;
    const [catalogue, setCatalogue] = useState<readonly GoogleFontEntry[]>([]);
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState<GoogleFontCategory | null>(null);
    const [highlight, setHighlight] = useState(value ?? "");
    // The family still being fetched, and whether it is still being asked for.
    const [preparing, setPreparing] = useState<{
        family: string;
        asking: boolean;
    } | null>(null);
    const prepareRef = useRef(prepare);
    useEffect(() => {
        prepareRef.current = prepare;
    });

    useEffect(() => {
        if (!showing || catalogue.length > 0) return;
        let live = true;
        void loadGoogleFonts().then((fonts) => {
            if (!live) return;
            // The text styles' family check, in the editor too (U1's seam).
            registerFontFamilies(fonts);
            setCatalogue(fonts);
        });
        return () => {
            live = false;
        };
    }, [showing, catalogue.length]);

    // The highlighted family's preview, a moment after the highlight rests.
    useEffect(() => {
        if (!showing || !highlight || previewed.has(highlight)) return;
        let timer: ReturnType<typeof setTimeout>;
        let tries = 0;
        let live = true;
        const ask = () => {
            void prepareRef.current(highlight).then((result) => {
                if (!live) return;
                if (result?.ready && result.files)
                    addPreviewFaces(result.files);
                // Not ready: the mirror job is storing the files, so ask again
                // while the family stays highlighted, a few times at most.
                const waiting = !!result && !result.ready;
                const asking = waiting && ++tries < PREPARE_TRIES;
                setPreparing(waiting ? { family: highlight, asking } : null);
                if (asking) timer = setTimeout(ask, PREPARE_RETRY_MS);
            });
        };
        timer = setTimeout(ask, 250);
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [showing, highlight]);

    const byFamily = useMemo(
        () => new Map(catalogue.map((f) => [f.family, f])),
        [catalogue],
    );
    const query = search.trim().toLowerCase();
    const fits = (family: string) => {
        const entry = byFamily.get(family);
        return (
            family.toLowerCase().includes(query) &&
            (!category || entry?.category === category)
        );
    };
    const top = presets.filter(fits);
    const rest: string[] = [];
    // The catalogue is in popularity order already.
    for (const f of catalogue) {
        if (rest.length >= SHOWN) break;
        if (!presets.includes(f.family) && fits(f.family)) rest.push(f.family);
    }

    const stack = (family: string) =>
        `"${family}", ${googleFontFallback(byFamily.get(family)?.category)}`;

    function choose(family: string | null) {
        onChoose(family);
        setOpen(false);
    }

    function item(family: string) {
        return (
            <CommandItem
                key={family}
                value={family}
                data-font-family={family}
                onSelect={() => choose(family)}
                style={{ fontFamily: stack(family) }}
                className="mx-1 min-h-[38px] gap-2.5 rounded-[7px] px-3 text-base"
            >
                <Check
                    aria-hidden
                    className={cn(
                        "size-4 shrink-0",
                        family === value ? "opacity-100" : "opacity-0",
                    )}
                />
                <span className="min-w-0 flex-1 truncate">{family}</span>
                <small className="shrink-0 font-sans text-xs text-muted-foreground">
                    {preparing?.family === family
                        ? preparing.asking
                            ? "Font is being prepared"
                            : FONT_NOT_READY
                        : CATEGORY_NAMES[
                              byFamily.get(family)?.category ?? "sans-serif"
                          ]}
                </small>
            </CommandItem>
        );
    }

    return (
        <section className="space-y-2" data-font-picker={label}>
            <h3 className="text-sm font-semibold">{label}</h3>
            <BrandPicker
                open={open}
                onOpenChange={(next) => {
                    setOpen(next);
                    setSearch("");
                    setHighlight(value ?? "");
                }}
                title={`${label} font`}
                className="w-[360px] max-w-[calc(100vw-24px)]"
                trigger={
                    <Button
                        type="button"
                        variant="outline"
                        aria-haspopup="listbox"
                        aria-expanded={open}
                        aria-label={`Change the ${label.toLowerCase()} font, now ${value ?? "the font pair's"}`}
                        className="h-auto min-h-11 w-full justify-start gap-2 rounded-[10px] bg-card px-3 py-2 text-left font-normal"
                    >
                        <span
                            className="min-w-0 flex-1 truncate text-[17px] leading-tight"
                            style={value ? { fontFamily: stack(value) } : {}}
                        >
                            {value ?? "From your font pair"}
                        </span>
                        <ChevronDown
                            aria-hidden
                            className="size-4 shrink-0 text-muted-foreground"
                        />
                    </Button>
                }
            >
                <Command
                    shouldFilter={false}
                    value={highlight}
                    onValueChange={setHighlight}
                    className="min-h-0 flex-1 rounded-none bg-transparent"
                >
                    <CommandInput
                        value={search}
                        onValueChange={setSearch}
                        placeholder="Search fonts"
                        aria-label="Search fonts"
                        className="text-sm"
                    />
                    <div
                        role="group"
                        aria-label="Kind of font"
                        className="flex flex-wrap gap-1 border-b px-2 py-2"
                    >
                        {GOOGLE_FONT_CATEGORIES.map((c) => (
                            <Button
                                key={c}
                                type="button"
                                size="sm"
                                variant={category === c ? "default" : "outline"}
                                aria-pressed={category === c}
                                data-ph-unmask=""
                                onClick={() =>
                                    setCategory(category === c ? null : c)
                                }
                                className="h-7 px-2 text-xs"
                            >
                                {CATEGORY_NAMES[c]}
                            </Button>
                        ))}
                    </div>
                    <CommandList className="max-h-[360px] min-h-0 flex-1 pb-1.5">
                        <CommandEmpty>
                            {catalogue.length === 0
                                ? "Loading fonts…"
                                : noMatchLine("fonts", search)}
                        </CommandEmpty>
                        {value ? (
                            <CommandGroup>
                                <CommandItem
                                    value="__pair__"
                                    onSelect={() => choose(null)}
                                    className="mx-1 min-h-[38px] rounded-[7px] px-3"
                                >
                                    Use the font pair&apos;s
                                </CommandItem>
                            </CommandGroup>
                        ) : null}
                        {top.length > 0 ? (
                            <CommandGroup heading="Your font pairs">
                                {top.map(item)}
                            </CommandGroup>
                        ) : null}
                        {rest.length > 0 ? (
                            <CommandGroup heading="All Google Fonts">
                                {rest.map(item)}
                            </CommandGroup>
                        ) : null}
                    </CommandList>
                </Command>
                <PickerFoot>
                    <p>
                        Served from Saroh, never from Google · ↑ ↓ to move ·
                        Enter to choose
                    </p>
                </PickerFoot>
            </BrandPicker>
        </section>
    );
}
