/** WCAG contrast helpers for the frame: button words pick white or ink. */
export const INK = "#1D1D1B";
export const WHITE = "#FFFFFF";

function channel(c: number): number {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
    const n = Number.parseInt(hex.slice(1), 16);
    return (
        0.2126 * channel((n >> 16) & 255) +
        0.7152 * channel((n >> 8) & 255) +
        0.0722 * channel(n & 255)
    );
}

export function contrast(a: string, b: string): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

/** White words if they read at 4.5:1 on the colour, else ink. */
export function textOn(hex: string): string {
    return contrast(hex, WHITE) >= 4.5 ? WHITE : INK;
}

/** The colour mixed toward white: a soft fill or a tinted background. */
export function tint(hex: string, amount: number): string {
    const n = Number.parseInt(hex.slice(1), 16);
    const mix = (c: number) => Math.round(c + (255 - c) * amount);
    const r = mix((n >> 16) & 255);
    const g = mix((n >> 8) & 255);
    const b = mix(n & 255);
    return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase()}`;
}

/**
 * The colour itself where it reads as words on white (4.5:1), else ink: links
 * and an outline button's words stay readable whatever the business picks.
 */
export function readableOnWhite(hex: string): string {
    return contrast(hex, WHITE) >= 4.5 ? hex : INK;
}
