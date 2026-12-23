/**
 * What each edition says on its gyms page. The page, its scenes and its motion
 * are one; the names, money and payment words below are the site's own, so no
 * India word can reach Global's page or the other way round.
 */
export type SceneId =
    | "fees"
    | "places"
    | "wait"
    | "remind"
    | "qr"
    | "trainer"
    | "lead"
    | "bill"
    | "ask"
    | "shop"
    | "account"
    | "checkin"
    | "nudge"
    | "batch"
    | "line"
    | "wa";

/** The sample gym's people and paper, as its scenes draw them. */
export interface GymsSample {
    /** Twelve first names for the class of twelve. */
    names: readonly string[];
    fee: number;
    fees: {
        title: string;
        /** The month's total, one figure per beat. */
        totals: readonly number[];
        rows: readonly { name: string; amount: number }[];
        how: string;
    };
    wait: { out: string; next: string; queue: readonly string[]; mail: string };
    late: readonly string[];
    payBy: string;
    trainer: { name: string; booked: Readonly<Record<number, string>> };
    lead: string;
    bill: {
        business: string;
        number: string;
        row: readonly [string, string];
        paidBy: string;
    };
    askAnswer: string;
    shopPrice: number;
    member: string;
    nudge: string;
    host: string;
}

export interface GymsHour {
    time: string;
    title: string;
    line: string;
    scene: SceneId;
    /** Not on sale in this edition yet: the hour says "Coming soon". */
    soon?: boolean;
}

export interface GymsWords {
    /** The sample money: a symbol and how the edition groups digits. */
    money: { symbol: string; locale: string };
    hero: { title: string; line: string };
    sample: GymsSample;
    /** Eight hours, 5:40 am to 10 pm. */
    day: readonly GymsHour[];
    features: {
        title: string;
        tiles: readonly { scene: SceneId; title: string; soon?: boolean }[];
    };
    crowd: { min: number; max: number; step: number; fee: number };
    pipe: { alt: string; account: string; fine: string };
    prices: {
        title: string;
        plans: Readonly<Record<string, { line: string; cta: string }>>;
        fine: string;
        link: string;
    };
    steps: {
        rows: readonly [string, number][];
        through: string;
        add: { title: string; line: string };
        ping: string;
        last: string;
    };
    faq: readonly { q: string; a: string }[];
}

export const COMING_SOON = "Coming soon";
