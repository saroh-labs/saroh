import type { FeatureIcon } from "@saroh/block-contract";

/**
 * The Highlights points' line icons (U2, 5 Dec layouts), drawn from the
 * stored name: the house stroke set of the 5 Dec boards, on a 24 grid with
 * round ends. Always beside a point's title, so `aria-hidden`. The editor's
 * icon picker draws the same marks. A `Record` over the contract's names, so
 * a name added there without a mark here does not compile.
 */
const PATHS: Record<FeatureIcon, string> = {
    leaf: "M5 19c0-8 5-14 14-14 0 9-6 14-14 14ZM5 19l8-8",
    box: "M3 8l9-4 9 4v8l-9 4-9-4V8ZM3 8l9 4 9-4M12 12v8",
    truck: "M3 6h11v10H3zM14 10h4l3 3v3h-7M5 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
    cup: "M4 8h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8ZM16 10h2a2 2 0 0 1 0 4h-2M7 4v2M11 3v3",
    gift: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0",
    calendar:
        "M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM4 10h16M9 3v4M15 3v4",
    clock: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l3 2",
    pin: "M12 21s-7-6.3-7-12a7 7 0 0 1 14 0c0 5.7-7 12-7 12ZM9.5 9a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
    phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z",
    chat: "M4 18V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8l-4 3Z",
    mail: "M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM4 7l8 6 8-6",
    check: "M5 12l5 5 9-10",
    bag: "M5 8h14l-1 12H6L5 8ZM9 8V6a3 3 0 0 1 6 0v2",
    user: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6",
};

export function FeatureIconMark({
    name,
    size = 22,
    strokeWidth = 1.6,
    className,
}: {
    name: FeatureIcon;
    size?: number;
    strokeWidth?: number;
    className?: string;
}) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={className}
        >
            <path d={PATHS[name]} />
        </svg>
    );
}
