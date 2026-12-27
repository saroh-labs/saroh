import type { ReactNode } from "react";

/**
 * A 24-grid line drawing in the text's colour, said to nobody: the frame
 * every hand-drawn mark on a site shares (the blocks' feature icons, the
 * looks' chrome icons, the gym looks' own), so each names only its paths
 * and its stroke.
 */
export function StrokeSvg({
    size,
    width,
    cap = "round",
    join = "round",
    className,
    children,
}: {
    size: number;
    width: number;
    cap?: "round" | "square" | "butt";
    join?: "round" | "miter";
    className?: string;
    children: ReactNode;
}) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={width}
            strokeLinecap={cap}
            strokeLinejoin={join}
            aria-hidden="true"
            className={className}
        >
            {children}
        </svg>
    );
}
