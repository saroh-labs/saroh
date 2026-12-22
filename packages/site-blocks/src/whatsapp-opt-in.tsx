"use client";

/**
 * "Send me updates on WhatsApp" at booking and checkout (DEC-306, WA6):
 * unticked until the customer ticks it, and drawn only while the business
 * has WhatsApp connected. In the site's own palette, never Saroh's.
 */
export function WhatsappOptIn({
    id,
    checked,
    onChange,
    className,
}: {
    id: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    className?: string;
}) {
    return (
        <div className={className}>
            <label
                htmlFor={id}
                className="text-site-fg flex cursor-pointer items-start gap-2.5 text-[14px]"
            >
                <input
                    id={id}
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => onChange(e.target.checked)}
                    className="accent-site-accent mt-0.5 size-4 shrink-0"
                />
                <span>Send me updates on WhatsApp</span>
            </label>
        </div>
    );
}
