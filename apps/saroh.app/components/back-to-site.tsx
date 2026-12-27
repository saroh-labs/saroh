import { ctaClasses } from "@saroh/site-blocks";
import { cn } from "@saroh/ui/lib/utils";

/** The way out of a paid page: back to the business's own site. */
export function BackToSite({
    href,
    businessName,
}: {
    /** Its site; null or absent, it has none live and nothing is drawn. */
    href: string | null | undefined;
    businessName: string;
}) {
    if (!href) return null;
    return (
        <a href={href} className={cn(ctaClasses("primary"), "w-full")}>
            Back to {businessName}
        </a>
    );
}
