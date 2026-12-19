import { cn } from "@saroh/ui/lib/utils";

/**
 * An email as the customer gets it: the renderer's HTML in a sandboxed
 * frame (no scripts, no same origin), so its styles stay inside and
 * nothing in it can act. The HTML is `@saroh/email-blocks`', which escapes
 * every word a business typed.
 */
export function EmailFramePreview({
    html,
    title,
    className,
}: {
    html: string;
    title: string;
    className?: string;
}) {
    return (
        <iframe
            title={title}
            sandbox=""
            srcDoc={html}
            className={cn("w-full border-0 bg-card", className)}
        />
    );
}
