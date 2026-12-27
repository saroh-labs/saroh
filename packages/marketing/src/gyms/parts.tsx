/** The gyms page's small drawn pieces: icons, a face, the QR block. */
export const ICONS = {
    check: "M5 12.5l4.5 4.5L19 7.5",
    mail: "M3.5 6.5h17v11h-17zM4 7l8 6 8-6",
    lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
    bell: "M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10 21h4",
    link: "M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2",
    play: "M8 5l11 7-11 7z",
    pause: "M8 5v14M16 5v14",
} as const;

export function Icon({
    name,
    className = "",
}: {
    name: keyof typeof ICONS;
    className?: string;
}) {
    return (
        <svg className={`ico ${className}`} viewBox="0 0 24 24" aria-hidden>
            <path d={ICONS[name]} />
        </svg>
    );
}

/** Where both sites keep the page's pictures (`public/shots/gyms`). */
export const PICTURES = "/shots/gyms";

/** A plain picture: every file is already small and sized for its place. */
export function Pic({
    file,
    alt = "",
    className,
    eager = false,
    look = false,
}: {
    file: string;
    alt?: string;
    className?: string;
    eager?: boolean;
    /** Follows the look the visitor picked in the hero. */
    look?: boolean;
}) {
    return (
        <img
            className={className}
            src={`${PICTURES}/${file}.webp`}
            alt={alt}
            loading={eager ? "eager" : "lazy"}
            data-lookimg={look || undefined}
        />
    );
}

export const Face = ({ n }: { n: number }) => (
    <Pic file={`coach${n}`} className="face" />
);

const finder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);

/** A QR-like block, the same every time. A drawing: it opens nothing. */
const QR_PATH = Array.from({ length: 21 * 21 }, (_, i) => {
    const x = i % 21;
    const y = Math.floor(i / 21);
    const lx = x > 13 ? x - 14 : x;
    const ly = y > 13 ? y - 14 : y;
    const on = finder(x, y)
        ? lx === 0 ||
          lx === 6 ||
          ly === 0 ||
          ly === 6 ||
          (lx > 1 && lx < 5 && ly > 1 && ly < 5)
        : (x * 7 + y * 13 + x * y * 3) % 5 < 2;
    return on ? `M${x} ${y}h1v1h-1z` : "";
}).join("");

export const Qr = () => (
    <svg className="qr" viewBox="-1 -1 23 23" aria-hidden>
        <path d={QR_PATH} />
    </svg>
);
