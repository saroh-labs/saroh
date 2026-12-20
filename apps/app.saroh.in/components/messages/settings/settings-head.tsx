import type { ReactNode } from "react";

/** A Messages settings section's heading, its one line, and its action. */
export function SettingsHead({
    title,
    description,
    action,
}: {
    title: string;
    description: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
                <h2 className="text-lg font-semibold">{title}</h2>
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    {description}
                </p>
            </div>
            {action}
        </div>
    );
}
