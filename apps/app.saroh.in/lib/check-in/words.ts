import type { CheckInLook, CheckInRules } from "./types";

/*
 * Check-in settings' words (FD-VG2-5-Settings): every option says what
 * happens. Our pick is the Recommended one (DEC-312).
 */

export type WayKey = "poster" | "ownCode" | "byHand" | "kiosk";

export const WAYS: readonly {
    key: WayKey;
    title: string;
    note: string;
    short: string;
}[] = [
    {
        key: "poster",
        title: "Desk QR poster",
        note: "Members scan the code at the desk with their own phone.",
        short: "the desk QR poster",
    },
    {
        key: "byHand",
        title: "Staff check in by hand",
        note: "Find the member by name or phone on Today.",
        short: "staff by hand",
    },
    {
        key: "kiosk",
        title: "Tablet at the desk",
        note: "A tablet shows the code. It changes every minute, so a photo of it won’t work from home.",
        short: "the tablet",
    },
];

export type ChoiceKey =
    "marks" | "whoMarks" | "credits" | "memberEmail" | "ownerNotice" | "ended";

export interface ChoiceSheet {
    title: string;
    intro: string;
    recommended: string;
    options: readonly { value: string; title: string; note: string }[];
}

export const CHOICES: Record<ChoiceKey, ChoiceSheet> = {
    marks: {
        title: "A scan also marks the class",
        intro: "What happens when a member who booked a class checks in.",
        recommended: "HOUR",
        options: [
            {
                value: "HOUR",
                title: "Yes, for a class about to start",
                note: "If their class starts soon, or started a little while ago, the scan marks their place Came. Otherwise it saves a gym visit.",
            },
            {
                value: "VISITS",
                title: "No, visits only",
                note: "Scans only save visits. Coaches mark every class by hand.",
            },
            {
                value: "ASK",
                title: "Ask the member",
                note: "The scan page lists what they could be here for, and they pick.",
            },
        ],
    },
    whoMarks: {
        title: "Who can mark people present",
        intro: "Marking by hand, for members without a phone and for a class at the door.",
        recommended: "STAFF",
        options: [
            {
                value: "STAFF",
                title: "All staff with Bookings",
                note: "Today only. Owner and Admin can also fix past days. Each mark says who made it.",
            },
            {
                value: "ADMINS",
                title: "Owner and Admin only",
                note: "Staff can see Today but not mark anyone.",
            },
            {
                value: "SCAN",
                title: "Nobody, scans only",
                note: "No marking by hand. This also turns off “Staff check in by hand”.",
            },
        ],
    },
    credits: {
        title: "Class pack credits at the door",
        intro: "When a check-in uses one of a member’s class credits.",
        recommended: "JOIN",
        options: [
            {
                value: "JOIN",
                title: "Only when they join a class",
                note: "A gym visit uses nothing. Joining a class at the door uses a credit, the same as booking online. The desk sees how many are left first.",
            },
            {
                value: "NEVER",
                title: "Never",
                note: "A check-in never uses a credit, even when they join a class at the door.",
            },
        ],
    },
    memberEmail: {
        title: "Email to the member after check-in",
        intro: "What the member gets after they scan. A check-in your team makes by hand sends none, and a member can stop these emails from the email itself or their account.",
        recommended: "NONE",
        options: [
            {
                value: "NONE",
                title: "No email",
                note: "The scan page is the confirmation. Visits show under “Your visits” in their account.",
            },
            {
                value: "WRONG",
                title: "Only when something is wrong",
                note: "For example, when their membership has ended.",
            },
            {
                value: "EVERY",
                title: "After every check-in",
                note: "One email for each visit.",
            },
        ],
    },
    ownerNotice: {
        title: "How you hear about an ended membership",
        intro: "When someone checks in with a membership that has ended.",
        recommended: "APP",
        options: [
            {
                value: "APP",
                title: "In the app",
                note: "A notice on Today, then it waits in Needs attention on Home.",
            },
            {
                value: "DAILY",
                title: "One email each evening",
                note: "A list of everyone who checked in that day with an ended membership.",
            },
            {
                value: "EACH",
                title: "An email each time",
                note: "One email for each check-in.",
            },
        ],
    },
    ended: {
        title: "Member with an ended membership",
        intro: "What the scan page does when their membership has ended.",
        recommended: "FLAG",
        options: [
            {
                value: "FLAG",
                title: "Let them in and flag it",
                note: "The visit is saved with a flag. They are asked to renew or pay at the desk.",
            },
            {
                value: "REFUSE",
                title: "Stop the check-in",
                note: "The scan page says their membership has ended. Nothing is saved.",
            },
        ],
    },
};

export const RECOMMENDED_RULES: CheckInRules = {
    poster: true,
    ownCode: false,
    byHand: true,
    kiosk: false,
    marks: "HOUR",
    windowBefore: 60,
    windowAfter: 15,
    whoMarks: "STAFF",
    credits: "JOIN",
    memberEmail: "NONE",
    ownerNotice: "APP",
    ended: "FLAG",
};

/**
 * `fresh` with what `mine` changed since `base` kept on top, field by field:
 * a late answer from the server never takes back what is being typed.
 */
export function mergeLook(
    base: CheckInLook,
    mine: CheckInLook,
    fresh: CheckInLook,
): CheckInLook {
    const over = <T extends object>(b: T, m: T, f: T): T => ({
        ...f,
        ...Object.fromEntries(
            Object.entries(m).filter(([k, v]) => v !== b[k as keyof T]),
        ),
    });
    return {
        poster: over(base.poster, mine.poster, fresh.poster),
        scanPage: over(base.scanPage, mine.scanPage, fresh.scanPage),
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

export const LOOK_LIMITS = {
    headline: 40,
    howItWorks: 120,
    noPhone: 90,
    message: 80,
} as const;

export function isRecommended(key: ChoiceKey, rules: CheckInRules): boolean {
    if (key === "marks") {
        return (
            rules.marks === "HOUR" &&
            rules.windowBefore === 60 &&
            rules.windowAfter === 15
        );
    }
    return rules[key] === CHOICES[key].recommended;
}

/** The row's value line. */
export function valueOf(key: ChoiceKey, rules: CheckInRules): string {
    if (key === "marks" && rules.marks === "HOUR") {
        return `Yes, if it starts within ${rules.windowBefore} min or started up to ${rules.windowAfter} min ago`;
    }
    const v = rules[key];
    return CHOICES[key].options.find((o) => o.value === v)?.title ?? String(v);
}

export function allRecommended(rules: CheckInRules): boolean {
    return (Object.keys(RECOMMENDED_RULES) as (keyof CheckInRules)[]).every(
        (k) => rules[k] === RECOMMENDED_RULES[k],
    );
}

/** "In short": the setup in two sentences. */
export function summaryOf(rules: CheckInRules): string {
    const ways = WAYS.filter((w) => rules[w.key]).map((w) => w.short);
    const marks =
        rules.marks === "HOUR"
            ? `A scan marks their class if it starts within ${rules.windowBefore} min.`
            : rules.marks === "ASK"
              ? "The scan page asks what they came for."
              : "Scans save visits only.";
    const ended =
        rules.ended === "FLAG"
            ? "Ended memberships are let in and flagged."
            : "Ended memberships are stopped.";
    return `Members check in with: ${ways.join(", ")}. ${marks} ${ended}`;
}

/** The change a way's switch makes, with the boards' rules. */
export function flipWay(
    rules: CheckInRules,
    key: WayKey,
): { change: Partial<CheckInRules> } | { refusal: string } {
    const on = !rules[key];
    if (
        !on &&
        WAYS.every((w) => w.key === key || !rules[w.key]) &&
        !rules.ownCode
    ) {
        return {
            refusal:
                "Keep at least one way on. Members need a way to check in.",
        };
    }
    if (on && key === "byHand" && rules.whoMarks === "SCAN") {
        return { change: { byHand: true, whoMarks: "STAFF" } };
    }
    return { change: { [key]: on } };
}
