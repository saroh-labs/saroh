"use client";

import type { SectionType } from "@saroh/block-contract";
import { Input } from "@saroh/ui/input";
import { Textarea } from "@saroh/ui/textarea";
import type { ChangeEvent, KeyboardEvent } from "react";

import { isLongText, isLongTextField } from "./long-text";

type Field = HTMLInputElement | HTMLTextAreaElement;

export interface BlockTextProps {
    value: string;
    onChange: (event: ChangeEvent<Field>) => void;
    id?: string;
    maxLength?: number;
    placeholder?: string;
    disabled?: boolean;
    autoFocus?: boolean;
    "aria-label"?: string;
    "aria-invalid"?: boolean;
    "aria-describedby"?: string;
}

/**
 * A block's text field: a text box that grows when the field is long
 * (DEC-295, `long-text.ts`), a one-line input otherwise. Name the field by
 * `block` + its contract `field` path, or by `field` + `maxLength` where the
 * component is shared by several blocks.
 *
 * The stored text of these fields is drawn on one line of flow, so Enter
 * never adds a line break: it does what Enter in the old input did.
 */
export function BlockText({
    block,
    field,
    ...props
}: BlockTextProps & { block?: SectionType; field: string }) {
    const long = block
        ? isLongText(block, field)
        : isLongTextField(field, props.maxLength);
    if (!long) return <Input {...props} />;
    return (
        <Textarea
            grow
            rows={2}
            // The phone text sheet keeps these words to one line too.
            data-one-line=""
            onKeyDown={enterLikeAnInput}
            {...props}
        />
    );
}

/** Enter submits the form the field sits in, as it would from an input. */
function enterLikeAnInput(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
}
