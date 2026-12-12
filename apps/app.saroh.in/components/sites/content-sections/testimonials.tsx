"use client";

import { Field } from "@saroh/ui/field";
import { Input } from "@saroh/ui/input";
import { Textarea } from "@saroh/ui/textarea";

import { StarRating } from "@/components/shared/fields/star-rating";
import type { TestimonialsContent } from "@/lib/sites/service";

import { LayoutWordField } from "@/components/sites/section-fields/layout-words";
import type { SectionFieldsProps } from "@/components/sites/section-fields/props";
import { RepeatedItems } from "@/components/sites/section-fields/repeated-items";

import { TextPhotoFields } from "./text-photo";

/** The contract's cap, so "Add" stops where the save would start failing. */
const MAX_ITEMS = 12;

/** The `testimonials` section's editor fields (#255). */
export function TestimonialsFields({
    section,
    onChange,
}: SectionFieldsProps<"testimonials">) {
    const c = section.content;
    const patch = (next: Partial<TestimonialsContent>) =>
        onChange({ ...section, content: { ...c, ...next } });

    return (
        <div className="grid gap-3">
            <Field label="Heading">
                <Input
                    value={c.heading ?? ""}
                    onChange={(e) => patch({ heading: e.target.value })}
                    placeholder="What our customers say"
                />
            </Field>

            {/* The Photo layout's photo (U2); no other layout reads it. */}
            {c.variant === "photo" ? (
                <TextPhotoFields
                    sides={false}
                    note="Beside the quote."
                    value={{ image: c.image }}
                    brief={c.imageBrief}
                    onChange={({ image }) => patch({ image })}
                />
            ) : null}
            {c.variant === "photo" ? (
                <>
                    <Field label="Link under the quote">
                        <Input
                            value={c.link ?? ""}
                            onChange={(e) =>
                                patch({ link: e.target.value || undefined })
                            }
                            placeholder="/book or https://…"
                        />
                    </Field>
                    <Field label="Its words">
                        <Input
                            value={c.linkLabel ?? ""}
                            onChange={(e) =>
                                patch({
                                    linkLabel: e.target.value || undefined,
                                })
                            }
                            placeholder="See the class"
                            maxLength={40}
                        />
                    </Field>
                </>
            ) : null}
            {/* The Reviews layout's words (owner, 10 Dec). */}
            {c.variant === "reviews" ? (
                <>
                    <LayoutWordField
                        field="boughtLabel"
                        label="Word after a name"
                        value={c.boughtLabel}
                        fallback="bought"
                        onChange={(boughtLabel) => patch({ boughtLabel })}
                    />
                    <LayoutWordField
                        field="replyLabel"
                        label="Word before your reply"
                        value={c.replyLabel}
                        fallback="Reply:"
                        onChange={(replyLabel) => patch({ replyLabel })}
                    />
                    <LayoutWordField
                        field="starsLabel"
                        label="Beside each star bar ({n} is the stars)"
                        value={c.starsLabel}
                        fallback="{n} stars"
                        onChange={(starsLabel) => patch({ starsLabel })}
                    />
                </>
            ) : null}
            <RepeatedItems
                items={c.items}
                onChange={(items) => patch({ items })}
                max={MAX_ITEMS}
                itemNoun="Quote"
                addLabel="Add a quote"
                fullMessage="That is the most this block carries."
                newItem={() => ({ quote: "", name: "" })}
            >
                {(item, set) => (
                    <>
                        <Field label="Quote">
                            <Textarea
                                grow
                                value={item.quote}
                                onChange={(e) => set({ quote: e.target.value })}
                                rows={3}
                                placeholder="In the customer's own words."
                            />
                        </Field>
                        <Field label="Name">
                            <Input
                                value={item.name}
                                onChange={(e) => set({ name: e.target.value })}
                                placeholder="Who said it (a quote needs a name)"
                            />
                        </Field>
                        <Field optional label="Role or detail">
                            <Input
                                value={item.role ?? ""}
                                onChange={(e) => set({ role: e.target.value })}
                                placeholder="Customer since 2019."
                            />
                        </Field>
                        <StarRating
                            value={item.rating ?? null}
                            onChange={(next) =>
                                set({ rating: next ?? undefined })
                            }
                        />
                    </>
                )}
            </RepeatedItems>
        </div>
    );
}
