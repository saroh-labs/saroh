import { cn } from "@saroh/ui/lib/utils";

import type { SubjectPart } from "@/lib/emails/list";

/** A detail inside words, as the editor draws it: a quiet tinted token. */
export const DETAIL_CHIP =
    "mx-0.5 inline-block rounded bg-warning-subtle px-1 text-warning-subtle-foreground";

/** A subject's words with its details as chips. */
export function SubjectLine({
    parts,
    className,
}: {
    parts: readonly SubjectPart[];
    className?: string;
}) {
    return (
        <span className={cn("min-w-0", className)}>
            {parts.map((p, i) =>
                "detail" in p ? (
                    <span key={i} className={DETAIL_CHIP}>
                        {p.detail}
                    </span>
                ) : (
                    <span key={i}>{p.text}</span>
                ),
            )}
        </span>
    );
}
