"use client";

import { useState, useSyncExternalStore } from "react";

import { cn } from "../cn";
import { ring } from "../ring";
import type { GalleryTemplate } from "./gallery";

import { ChoiceChip } from "../fields/choice-chip";
import { BrowserFrame } from "./browser-frame";
import { TemplatePageView } from "./template-page-view";
import type { PreviewDevice } from "./template-preview";

function Toggle({
    label,
    options,
    value,
    onChange,
}: {
    label: string;
    options: readonly { id: string; label: string }[];
    value: string;
    onChange: (id: string) => void;
}) {
    return (
        <div
            role="group"
            aria-label={label}
            className="flex flex-wrap gap-1 rounded-full border border-border bg-card p-1"
        >
            {options.map((o) => {
                const on = o.id === value;
                return (
                    <ChoiceChip
                        key={o.id}
                        look="segment"
                        aria-pressed={on}
                        on={on}
                        onClick={() => onChange(o.id)}
                    >
                        {o.label}
                    </ChoiceChip>
                );
            })}
        </div>
    );
}

const noSubscribe = () => () => undefined;

/** The `?profile=` a link carries, when it names one of the template's. */
export function linkedProfile(
    template: Pick<GalleryTemplate, "profiles">,
    search: string,
): string | null {
    const id = new URLSearchParams(search).get("profile");
    return template.profiles?.some((p) => p.id === id) ? id : null;
}

/** The template as one of its businesses draws it; itself without one. */
export function shownAs(
    template: GalleryTemplate,
    profileId: string | null,
): GalleryTemplate {
    const p = template.profiles?.find((x) => x.id === profileId);
    if (!p) return template;
    const { id: _id, name: _name, ...dress } = p;
    return { ...template, ...dress };
}

/**
 * The detail page's look at the template (Templates design, Gym): its pages
 * as a switcher (when it has more than one), Desktop or Phone, and the page
 * in a browser frame that scrolls inside itself, as the site would. A
 * dressed template (Complete) has "See it as" too: one of its businesses,
 * in the address (`?profile=`) so it can be linked (layout library U11).
 */
export function TemplateViewer({
    template,
    labels,
}: {
    template: GalleryTemplate;
    labels: {
        pages: string;
        device: string;
        desktop: string;
        phone: string;
        /** Complete's business switcher; "See it as" when not given. */
        seeAs?: string;
    };
}) {
    // The address's `?profile=`, read once on the client: the page is
    // built ahead, so the server draws the first business.
    const search = useSyncExternalStore(
        noSubscribe,
        () => window.location.search,
        () => "",
    );
    const [chosen, setChosen] = useState<string | null>(null);
    const profile =
        chosen ??
        linkedProfile(template, search) ??
        template.profiles?.[0]?.id ??
        null;
    const seeAs = (id: string) => {
        setChosen(id);
        const url = new URL(window.location.href);
        url.searchParams.set("profile", id);
        window.history.replaceState(null, "", url);
    };
    const shown = shownAs(template, profile);
    const [path, setPath] = useState(template.pages[0]?.path ?? "/");
    const [device, setDevice] = useState<PreviewDevice>("desktop");
    const page = shown.pages.find((p) => p.path === path) ?? shown.pages.at(0);
    const phone = device === "phone";

    return (
        <div className="grid gap-5">
            {template.profiles && profile ? (
                <Toggle
                    label={labels.seeAs ?? "See it as"}
                    options={template.profiles.map((p) => ({
                        id: p.id,
                        label: p.name,
                    }))}
                    value={profile}
                    onChange={seeAs}
                />
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-3">
                {shown.pages.length > 1 ? (
                    <Toggle
                        label={labels.pages}
                        options={shown.pages.map((p) => ({
                            id: p.path,
                            label: p.title,
                        }))}
                        value={page?.path ?? path}
                        onChange={setPath}
                    />
                ) : (
                    <span />
                )}
                <Toggle
                    label={labels.device}
                    options={[
                        { id: "desktop", label: labels.desktop },
                        { id: "phone", label: labels.phone },
                    ]}
                    value={device}
                    onChange={(id) => setDevice(id as PreviewDevice)}
                />
            </div>
            <BrowserFrame
                host={`${shown.sample.host}${page && page.path !== "/" ? page.path : ""}`}
                className={cn(
                    "w-full justify-self-center shadow-mk-shot",
                    phone && "max-w-[390px]",
                )}
            >
                {page ? (
                    <div
                        tabIndex={0}
                        role="region"
                        aria-label={`${template.name}, ${page.title} page`}
                        data-template-view={`${page.path}:${device}`}
                        className={cn(
                            `overflow-y-auto overscroll-contain ${ring({ offset: "inset" })}`,
                            phone
                                ? "h-[min(720px,80vh)]"
                                : "aspect-[16/10] max-h-[80vh]",
                        )}
                    >
                        <TemplatePageView
                            template={shown}
                            page={page}
                            device={device}
                            priority
                            sizes={
                                phone
                                    ? "390px"
                                    : "(min-width: 1280px) 1180px, 100vw"
                            }
                        />
                    </div>
                ) : null}
            </BrowserFrame>
        </div>
    );
}
