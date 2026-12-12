"use client";

import { EmptyState } from "@saroh/ui/data-state";
import { Field } from "@saroh/ui/field";
import { TextLink } from "@saroh/ui/text-link";

import { Input } from "@saroh/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@saroh/ui/select";
import { Textarea } from "@saroh/ui/textarea";

import { TextPhotoFields } from "@/components/sites/content-sections/text-photo";
import {
    AskWordFields,
    LayoutWordField,
} from "@/components/sites/section-fields/layout-words";
import type { SectionFieldsProps } from "@/components/sites/section-fields/props";
import type { BookingContent } from "@/lib/sites/service";
import { ServicesLoadNotice } from "./services-load-notice";

/** Each 5 Dec layout's own words: [field, label, default]. */
const LAYOUT_WORDS: Partial<
    Record<string, readonly (readonly [BookingWordKey, string, string])[]>
> = {
    nextOpen: [
        ["nextOpenLabel", "Over the times", "Next open"],
        ["openNote", "Beside it", "Every time shown is open"],
        ["allTimesLabel", "Link to every time", "See every time"],
    ],
    monthStrip: [
        ["rangeLabel", "After the month, over the days", "next two weeks"],
        ["allTimesLabel", "Link to every time", "See every time"],
    ],
    picker: [
        ["pickDayLabel", "Over the days", "Pick a day"],
        ["pickTimeLabel", "Over the times, before the day", "Pick a time on"],
        ["nextLabel", "Button to go on", "Next: your details"],
    ],
    photo: [
        ["nextOpenLabel", "Before the soonest time", "Next open"],
        ["bookLabel", "Book button, before the time", "Book"],
        ["allTimesLabel", "Link to every time", "Other times"],
    ],
    oneLine: [
        ["nextOpenLabel", "Before the soonest time", "Next open"],
        ["bookLabel", "Book button, before the time", "Book"],
        ["allTimesLabel", "Link to every time", "See every time"],
    ],
};

type BookingWordKey =
    | "nextOpenLabel"
    | "bookLabel"
    | "allTimesLabel"
    | "pickDayLabel"
    | "pickTimeLabel"
    | "nextLabel"
    | "rangeLabel"
    | "openNote";

/**
 * The words the 5 Dec layouts draw (owner, 5 Dec: every word is the
 * merchant's), and the ways to ask they offer when nothing is open.
 */
function BookingWordFields({
    content: c,
    patch,
}: {
    content: BookingContent & { variant?: string };
    patch: (next: Partial<BookingContent>) => void;
}) {
    const words = c.variant ? LAYOUT_WORDS[c.variant] : undefined;
    if (!words) return null;
    return (
        <>
            {words.map(([key, label, fallback]) => (
                <LayoutWordField
                    key={key}
                    label={label}
                    field={key}
                    value={c[key]}
                    fallback={fallback}
                    onChange={(next) => patch({ [key]: next })}
                />
            ))}
            <AskWordFields value={c} onChange={patch} />
        </>
    );
}

/**
 * The `booking` section's editor fields.
 *
 * Split out of `site-editor.tsx` (#260), which had grown to 2759 lines against
 * a repo standard of 400 — and which every new block type had to edit. Adding a
 * block is now adding a file.
 *
 * No "Submit button label" or "Success message": the block has drawn
 * neither since A9, when booking moved to the booking page (`/book`) and its
 * sign-in. A stored section may still carry them; they are kept, not edited.
 */
export function BookingFields({
    section,
    services: load,
    onChange,
}: SectionFieldsProps<"booking">) {
    const services = load.status === "ready" ? load.services : [];
    const c = section.content;
    const patch = (next: Partial<BookingContent>) =>
        onChange({ ...section, content: { ...c, ...next } });
    // Prefer active services, but keep a currently-selected archived one
    // visible so the author sees what's set.
    const options = services.filter(
        (s) => s.status === "ACTIVE" || s.id === c.serviceId,
    );
    const selectedMissing =
        c.serviceId !== undefined &&
        !services.some((s) => s.id === c.serviceId);
    return (
        <div className="grid gap-3">
            <Field label="Service">
                {load.status !== "ready" ? (
                    <ServicesLoadNotice load={load} />
                ) : services.length === 0 ? (
                    <EmptyState
                        size="inline"
                        title="No services yet"
                        description="Add one, then pick it here."
                        action={
                            <TextLink href="/services/new">
                                New service
                            </TextLink>
                        }
                    />
                ) : (
                    <Select
                        value={c.serviceId ?? ""}
                        onValueChange={(v) => patch({ serviceId: v })}
                    >
                        <SelectTrigger aria-label="Service">
                            <SelectValue placeholder="Choose a service" />
                        </SelectTrigger>
                        <SelectContent>
                            {options.map((s) => (
                                <SelectItem key={s.id} value={s.id}>
                                    {s.name}
                                    {s.status === "ARCHIVED"
                                        ? " (archived)"
                                        : ""}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
                {load.status === "ready" && selectedMissing && (
                    <p className="text-xs text-muted-foreground">
                        The selected service is no longer available. Choose
                        another.
                    </p>
                )}
            </Field>
            <Field label="Title">
                <Input
                    value={c.title ?? ""}
                    onChange={(e) => patch({ title: e.target.value })}
                    placeholder="Book a time"
                />
            </Field>
            <Field label="Description">
                <Textarea
                    grow
                    value={c.description ?? ""}
                    onChange={(e) => patch({ description: e.target.value })}
                    rows={2}
                    placeholder="Pick a time that suits you."
                />
            </Field>
            <Field
                optional
                label="Before you book"
                hint="A note customers read before they choose a time."
            >
                <Textarea
                    grow
                    value={c.beforeYouBook ?? ""}
                    onChange={(e) =>
                        patch({ beforeYouBook: e.target.value || undefined })
                    }
                    rows={2}
                    maxLength={600}
                    placeholder="Come ten minutes early and bring any reports."
                />
            </Field>
            {/* The Photo layout's photo (U2); no other layout reads it. */}
            {c.variant === "photo" ? (
                <TextPhotoFields
                    sides={false}
                    note="Beside the next open times."
                    value={{ image: c.image }}
                    brief={c.imageBrief}
                    onChange={({ image }) => patch({ image })}
                />
            ) : null}
            <BookingWordFields content={c} patch={patch} />
        </div>
    );
}
