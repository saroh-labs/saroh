"use client";

import { Field } from "@saroh/ui/field";
import { Input } from "@saroh/ui/input";
import { Textarea } from "@saroh/ui/textarea";

import type { FaqContent } from "@/lib/sites/service";

import { BlockText } from "@/components/sites/section-fields/block-text";
import {
    AskWordFields,
    LayoutWordField,
} from "@/components/sites/section-fields/layout-words";
import { OptionSwitch } from "@/components/sites/section-fields/option-switch";
import type { SectionFieldsProps } from "@/components/sites/section-fields/props";
import { RepeatedItems } from "@/components/sites/section-fields/repeated-items";

/** The contract's cap, so "Add" stops where the save would start failing. */
const MAX_ITEMS = 20;

/** The `faq` section's editor fields (#255). */
export function FaqFields({ section, onChange }: SectionFieldsProps<"faq">) {
    const c = section.content;
    const patch = (next: Partial<FaqContent>) =>
        onChange({ ...section, content: { ...c, ...next } });

    return (
        <div className="grid gap-3">
            <Field label="Heading">
                <Input
                    value={c.heading ?? ""}
                    onChange={(e) => patch({ heading: e.target.value })}
                    placeholder="Questions we get asked"
                />
            </Field>
            <Field label="Intro">
                <Textarea
                    grow
                    value={c.intro ?? ""}
                    onChange={(e) => patch({ intro: e.target.value })}
                    rows={2}
                    placeholder="One line under the heading, if it needs one."
                />
            </Field>

            {/* The Split and Band layouts' ways to ask (U2, U6). */}
            {c.variant === "split" || c.variant === "band" ? (
                <OptionSwitch
                    label="Show ways to ask"
                    checked={c.showAsk === true}
                    onChange={(on) => patch({ showAsk: on ? true : undefined })}
                    note="Call, WhatsApp and Message beside the answers, from your contact details."
                />
            ) : null}
            {/* The ways to ask's own words (5 Dec), where they show. */}
            {c.showAsk === true && c.variant === "split" ? (
                <>
                    <LayoutWordField
                        label="Line over the ways to ask"
                        field="askLine"
                        value={c.askLine}
                        fallback="Not here? Ask us."
                        maxLength={160}
                        onChange={(askLine) => patch({ askLine })}
                    />
                    <AskWordFields value={c} onChange={patch} />
                </>
            ) : null}
            {c.showAsk === true && c.variant === "band" ? (
                <AskWordFields
                    value={c}
                    onChange={patch}
                    only={["whatsappLabel"]}
                    whatsappFallback="Ask on WhatsApp"
                />
            ) : null}
            <RepeatedItems
                items={c.items}
                onChange={(items) => patch({ items })}
                max={MAX_ITEMS}
                itemNoun="Question"
                addLabel="Add a question"
                fullMessage="That is the most this block carries. Twenty questions is a page of its own."
                newItem={() => ({ question: "", answer: "" })}
            >
                {(item, set) => (
                    <>
                        <Field label="Question">
                            <BlockText
                                block="faq"
                                field="items.question"
                                value={item.question}
                                onChange={(e) =>
                                    set({ question: e.target.value })
                                }
                                placeholder="Do you deliver?"
                            />
                        </Field>
                        <Field label="Answer">
                            <Textarea
                                grow
                                value={item.answer}
                                onChange={(e) =>
                                    set({ answer: e.target.value })
                                }
                                rows={3}
                                placeholder="Line breaks are kept."
                            />
                        </Field>
                    </>
                )}
            </RepeatedItems>
        </div>
    );
}
