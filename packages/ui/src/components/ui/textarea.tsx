import * as React from "react";
import { cn } from "../../lib/utils";
import { fieldFocus, fieldStates } from "./input";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    /**
     * Grows with its text (DEC-295): two lines at least, ten at most, then it
     * scrolls. `field-sizing: content` does it; where a browser lacks that,
     * the height is set from the text after each render.
     */
    grow?: boolean;
}

const supportsFieldSizing = () =>
    typeof CSS !== "undefined" && CSS.supports("field-sizing", "content");

/** A long text field. Its states are `Input`'s, from the same two strings. */
const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
    ({ className, grow = false, ...props }, ref) => {
        const own = React.useRef<HTMLTextAreaElement | null>(null);
        React.useLayoutEffect(() => {
            const box = own.current;
            if (!grow || !box || supportsFieldSizing()) return;
            box.style.height = "auto";
            box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
        });
        return (
            <textarea
                className={cn(
                    "flex w-full rounded-md border border-input bg-field px-3 py-2 text-sm placeholder:text-muted-foreground coarse:text-base",
                    grow
                        ? "max-h-[calc(10lh+1rem+2px)] min-h-[calc(2lh+1rem+2px)] resize-none overflow-y-auto [field-sizing:content]"
                        : "min-h-[80px]",
                    fieldFocus,
                    fieldStates,
                    className,
                )}
                ref={(node) => {
                    own.current = node;
                    if (typeof ref === "function") ref(node);
                    else if (ref) ref.current = node;
                }}
                {...props}
            />
        );
    },
);
Textarea.displayName = "Textarea";

export { Textarea };
