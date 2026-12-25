import { BadRequestException } from "@nestjs/common";

/*
 * What members see (DEC-313, FD-VG2-5-Customise): the desk poster's style,
 * size, words and parts, and what the page after a scan shows. Stored as
 * one JSON value; read through `lookOf`, which fills anything missing with
 * the Recommended pick, and written through `parseLook`, which refuses what
 * the screen would refuse. Plain text only; members only ever see it in the
 * business's own look.
 */

export const POSTER_STYLES = ["brand", "plain", "kiosk"] as const;
export const POSTER_SIZES = ["A4", "A5"] as const;

export const LOOK_LIMITS = {
    headline: 40,
    howItWorks: 120,
    noPhone: 90,
    message: 80,
} as const;

export interface CheckInLook {
    poster: {
        style: (typeof POSTER_STYLES)[number];
        size: (typeof POSTER_SIZES)[number];
        headline: string;
        howItWorks: string;
        noPhone: string;
        showLogo: boolean;
        showPhoto: boolean;
        showAddress: boolean;
        showNoPhone: boolean;
    };
    scanPage: {
        greeting: boolean;
        classToday: boolean;
        daysLeft: boolean;
        visitsThisMonth: boolean;
        messageOn: boolean;
        message: string;
    };
}

export const RECOMMENDED_LOOK: CheckInLook = {
    poster: {
        style: "brand",
        size: "A4",
        headline: "Scan to check in",
        howItWorks:
            "Open your camera, scan, tap Check in. First time, we send you a code.",
        noPhone:
            "No phone with you? Tell the desk your name and we will check you in.",
        showLogo: true,
        showPhoto: true,
        showAddress: true,
        showNoPhone: true,
    },
    scanPage: {
        greeting: true,
        classToday: true,
        daysLeft: true,
        visitsThisMonth: false,
        messageOn: false,
        message: "Water is free at the bar. Bring your own towel.",
    },
};

type Obj = Record<string, unknown>;

function obj(v: unknown): Obj {
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {};
}

function bool(v: unknown, fallback: boolean): boolean {
    return typeof v === "boolean" ? v : fallback;
}

function oneOf<T extends readonly string[]>(
    list: T,
    v: unknown,
    fallback: T[number],
): T[number] {
    return typeof v === "string" && (list as readonly string[]).includes(v)
        ? v
        : fallback;
}

/** Plain text on one line: control characters out, spaces squeezed. */
function clean(v: string): string {
    const printable = [...v]
        .map((ch) => {
            const code = ch.charCodeAt(0);
            return code < 32 || code === 127 ? " " : ch;
        })
        .join("");
    return printable.replace(/\s+/g, " ").trim();
}

function text(v: unknown, fallback: string, max: number): string {
    return typeof v === "string" ? clean(v).slice(0, max) : fallback;
}

/** The stored value, with the Recommended pick for anything missing. */
export function lookOf(raw: unknown): CheckInLook {
    const p = obj(obj(raw).poster);
    const s = obj(obj(raw).scanPage);
    const R = RECOMMENDED_LOOK;
    return {
        poster: {
            style: oneOf(POSTER_STYLES, p.style, R.poster.style),
            size: oneOf(POSTER_SIZES, p.size, R.poster.size),
            headline: text(p.headline, R.poster.headline, LOOK_LIMITS.headline),
            howItWorks: text(
                p.howItWorks,
                R.poster.howItWorks,
                LOOK_LIMITS.howItWorks,
            ),
            noPhone: text(p.noPhone, R.poster.noPhone, LOOK_LIMITS.noPhone),
            showLogo: bool(p.showLogo, R.poster.showLogo),
            showPhoto: bool(p.showPhoto, R.poster.showPhoto),
            showAddress: bool(p.showAddress, R.poster.showAddress),
            showNoPhone: bool(p.showNoPhone, R.poster.showNoPhone),
        },
        scanPage: {
            greeting: bool(s.greeting, R.scanPage.greeting),
            classToday: bool(s.classToday, R.scanPage.classToday),
            daysLeft: bool(s.daysLeft, R.scanPage.daysLeft),
            visitsThisMonth: bool(
                s.visitsThisMonth,
                R.scanPage.visitsThisMonth,
            ),
            messageOn: bool(s.messageOn, R.scanPage.messageOn),
            message: text(s.message, R.scanPage.message, LOOK_LIMITS.message),
        },
    };
}

/**
 * A change to what members see: the whole value, checked. Too long is
 * refused rather than cut, and an empty headline (or an empty message
 * that is switched on) is refused with the screen's words.
 */
export function parseLook(raw: unknown): CheckInLook {
    const p = obj(obj(raw).poster);
    const s = obj(obj(raw).scanPage);
    const long = (v: unknown, max: number) =>
        typeof v === "string" && clean(v).length > max;
    if (
        long(p.headline, LOOK_LIMITS.headline) ||
        long(p.howItWorks, LOOK_LIMITS.howItWorks) ||
        long(p.noPhone, LOOK_LIMITS.noPhone) ||
        long(s.message, LOOK_LIMITS.message)
    ) {
        throw new BadRequestException("That's longer than the line allows.");
    }
    const look = lookOf(raw);
    if (!look.poster.headline) {
        throw new BadRequestException(
            "Add a headline, so members know what the code is for.",
        );
    }
    if (look.scanPage.messageOn && !look.scanPage.message) {
        throw new BadRequestException("Write your message, or turn it off.");
    }
    return look;
}
