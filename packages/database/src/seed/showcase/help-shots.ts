import type { SeedAskConversation } from "../ask-ai-conversations";
import {
    cardWhen,
    dayLabel,
    endOfLocalDay,
    writeAskConversations,
} from "../ask-ai-conversations";
import { OWNER_EMAIL } from "../data";
import type { Db } from "../helpers";
import { id } from "../helpers";

/**
 * What Help's AI apps and API shots need on the shots database
 * (`db:seed:showcase --shots`, the Marketing shots workflow), layered on the
 * showcase and never part of it: Northwind's API rows would unlock the keys
 * the browser specs expect locked (`settings-api-and-ai-apps.spec.ts`).
 *
 * - AI apps: Claude connected to Gulmohar Salon & Bridal, ChatGPT to Pulse
 *   Fitness and n8n (an unverified app) to Kavi Dental, each by the demo
 *   owner, with a few changes it made (`help-connect-*-6`, `-1`). Each
 *   consent has no `referenceId`, so a sign-in by hand to the same business
 *   still asks to Allow (`help-connect-*-4`, `help-connect-other-ai-apps-5`).
 *   Claude's and ChatGPT's apps are rows as their Client ID Metadata
 *   Documents would leave them (`cimd`; a real sign-in refetches Claude's);
 *   ChatGPT's address is a sample, never fetched. n8n's is as a dynamic
 *   registration leaves it, with a sample address.
 * - API keys and webhooks at Northwind: the three API switches on, its plan's
 *   key and webhook rows granted, one server key (a digest no token matches)
 *   and one address with a delivered test (a placeholder secret: nothing is
 *   sent from this database).
 * - Ask AI at Gulmohar (`help-ask-ai-*`): switched on, and three
 *   conversations already asked, so the capture needs no model key: this
 *   week's bookings as a table, a booking move waiting for Move booking, and
 *   another already moved, with Undo. Built from the salon's own upcoming
 *   bookings; sealed with `AI_TEXT_ENC_KEY` (none written without it).
 *
 * Idempotent: every row is upserted on a `seed_sc_shots_` id; the reset
 * removes them with their businesses (and the two OAuth tables by id).
 */

const N = (...parts: (string | number)[]) => id("sc", "shots", ...parts);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const SCOPES = ["saroh:read", "saroh:write", "offline_access"];

const APPS = [
    {
        key: "claude",
        clientId: "https://claude.ai/oauth/mcp-oauth-client-metadata",
        name: "Claude",
        redirect: "https://claude.ai/api/mcp/auth_callback",
        cimd: true,
        org: "seed_sc_ns_org",
        connectedDaysAgo: 6,
        changes: [
            "Added a Bridal trial section to the home page's draft.",
            "Changed the price of Keratin smoothing.",
            "Moved a Saturday haircut to 11:30.",
        ],
    },
    {
        key: "chatgpt",
        clientId: "https://chatgpt.com/oauth/saroh-shots-sample",
        name: "ChatGPT",
        redirect: "https://chatgpt.com/oauth/saroh-shots-sample/callback",
        cimd: true,
        org: "seed_sc_pulse_org",
        connectedDaysAgo: 4,
        changes: [
            "Changed Sunday's hours to 8:00 AM to 2:00 PM.",
            "Added a Saturday 7:00 AM HIIT class.",
        ],
    },
    {
        key: "n8n",
        clientId: N("n8n"),
        name: "n8n",
        redirect: "https://n8n.example.com/rest/oauth2-credential/callback",
        cimd: false,
        org: "seed_sc_kavi_org",
        connectedDaysAgo: 9,
        changes: [
            "Added a customer from the website's enquiry form.",
            "Added a note to an enquiry.",
        ],
    },
] as const;

/** Northwind's plan rows for keys and webhooks, as staff grant them. */
const API_ROWS = ["api-storefront", "api-secret", "api-keys", "webhooks"];
const API_FLAGS = ["API_SECRET", "API_STOREFRONT", "API_WEBHOOKS"];
const NORTHWIND = "seed_org";

export async function seedHelpShots(prisma: Db, now: Date): Promise<void> {
    const owner = await prisma.user.findUniqueOrThrow({
        where: { email: OWNER_EMAIL },
        select: { id: true },
    });
    const ago = (ms: number) => new Date(now.getTime() - ms);

    for (const app of APPS) {
        const client = {
            clientId: app.clientId,
            name: app.name,
            redirectUris: [app.redirect],
            clientDiscoveryId: app.cimd ? "cimd" : null,
            tokenEndpointAuthMethod: "none",
            grantTypes: ["authorization_code", "refresh_token"],
            responseTypes: ["code"],
            requirePKCE: true,
            disabled: false,
        };
        await prisma.oauthClient.upsert({
            where: { id: N("client", app.key) },
            update: client,
            create: {
                id: N("client", app.key),
                ...client,
                createdAt: ago(app.connectedDaysAgo * DAY),
                updatedAt: ago(app.connectedDaysAgo * DAY),
            },
        });
        const connectionId = N("consent", app.key);
        const consent = {
            clientId: app.clientId,
            userId: owner.id,
            referenceId: null,
            scopes: SCOPES,
            organizationIds: [app.org],
            createdAt: ago(app.connectedDaysAgo * DAY),
            updatedAt: ago(app.connectedDaysAgo * DAY),
            lastUsedAt: ago(2 * HOUR),
        };
        await prisma.oauthConsent.upsert({
            where: { id: connectionId },
            update: consent,
            create: { id: connectionId, ...consent },
        });
        for (let n = 0; n < app.changes.length; n++) {
            const summary = app.changes[n];
            const row = {
                organizationId: app.org,
                userId: owner.id,
                connectionId,
                clientName: app.name,
                tool: "seeded_change",
                summary,
                createdAt: ago(2 * HOUR + n * DAY),
            };
            await prisma.mcpActivity.upsert({
                where: { id: N("activity", app.key, n) },
                update: row,
                create: { id: N("activity", app.key, n), ...row },
            });
        }
    }

    for (const flagKey of API_FLAGS) {
        await prisma.featureFlag.upsert({
            where: { key: flagKey },
            update: {},
            create: {
                id: `flag_${flagKey}`,
                key: flagKey,
                description: `Kill switch for the public API (${flagKey}). Off by default.`,
                enabledByDefault: false,
            },
        });
        await prisma.featureFlagOverride.upsert({
            where: {
                flagKey_organizationId: { flagKey, organizationId: NORTHWIND },
            },
            update: { enabled: true },
            create: {
                id: N("flag", flagKey),
                flagKey,
                organizationId: NORTHWIND,
                enabled: true,
            },
        });
    }
    for (const row of API_ROWS) {
        const grant = {
            organizationId: NORTHWIND,
            kind: "grant",
            key: row,
            moduleKey: row,
            value: null,
            revokedAt: null,
            expiresAt: null,
            reason: "Help shots: the public API on a plan with it",
            grantedByUserId: owner.id,
        };
        await prisma.entitlementOverride.upsert({
            where: { id: N("grant", row) },
            update: grant,
            create: { id: N("grant", row), ...grant },
        });
    }

    const key = {
        organizationId: NORTHWIND,
        createdByUserId: owner.id,
        kind: "SECRET" as const,
        edition: "INDIA" as const,
        name: "Accounts sync",
        prefix: "sk_live_q7Rm",
        // Not a digest of any token: this key can't be used.
        tokenDigest: N("key", "accounts-sync", "no-token"),
        scope: ["store:read", "service:read", "order:read", "contact:read"],
        allowedOrigins: [],
        lastUsedAt: ago(3 * HOUR),
        createdAt: ago(12 * DAY),
    };
    await prisma.apiKey.upsert({
        where: { id: N("key", "accounts-sync") },
        update: key,
        create: { id: N("key", "accounts-sync"), ...key },
    });

    const endpointId = N("webhook", "order-sync");
    const endpoint = {
        organizationId: NORTHWIND,
        createdByUserId: owner.id,
        name: "Order sync",
        url: "https://hooks.example.com/saroh/orders",
        events: ["order.created", "order.paid"],
        secretCiphertext: "placeholder",
        secretIv: "placeholder",
        secretAuthTag: "placeholder",
        createdAt: ago(5 * DAY),
    };
    await prisma.webhookEndpoint.upsert({
        where: { id: endpointId },
        update: endpoint,
        create: { id: endpointId, ...endpoint },
    });
    const delivery = {
        organizationId: NORTHWIND,
        endpointId,
        event: "ping",
        payload: { ping: true },
        status: "DELIVERED" as const,
        attempts: 1,
        lastStatusCode: 200,
        lastAttemptAt: ago(10 * 60_000),
        deliveredAt: ago(10 * 60_000),
        createdAt: ago(10 * 60_000),
    };
    await prisma.webhookDelivery.upsert({
        where: { id: N("delivery", "ping") },
        update: delivery,
        create: { id: N("delivery", "ping"), ...delivery },
    });
    // help-take-deposit-4: Northwind's Warehouse walkthrough takes a 50%
    // deposit, so its booking page's Paying offers the deposit or the full
    // price. updateMany: a seed without the service changes nothing.
    await prisma.service.updateMany({
        where: { id: "seed_service_1", organizationId: NORTHWIND },
        data: { depositMode: "PERCENT_50" },
    });
    // help-monthly-plan-3: a draft plan at Northwind, opened from its row's
    // menu and never published. Sample words and price.
    const draftPlan = {
        name: "Packing supplies, monthly",
        description: "Tape, boxes and mailers, delivered each month.",
        price: 1200,
        currency: "INR",
        interval: "MONTH",
        status: "DRAFT",
        classesPerMonth: null,
    };
    await prisma.subscriptionPlan.upsert({
        where: { id: N("plan", "packing") },
        update: draftPlan,
        create: {
            id: N("plan", "packing"),
            organizationId: NORTHWIND,
            createdAt: ago(2 * DAY),
            updatedAt: ago(2 * DAY),
            ...draftPlan,
        },
    });
    await seedGulmoharAskAi(prisma, now, owner.id);
    console.log("[showcase] help shots: AI connections and Northwind's API");
}

const GULMOHAR = "seed_sc_ns_org";
const ZONE = "Asia/Kolkata";

/** `hour`:00 on the first Saturday after today, in the salon's zone (IST, +5:30). */
function nextSaturday(now: Date, hour: number): Date {
    const [y, m, d] = now
        .toLocaleDateString("en-CA", { timeZone: ZONE })
        .split("-")
        .map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const ahead = (6 - weekday + 7) % 7 || 7;
    return new Date(Date.UTC(y, m - 1, d + ahead, hour, 0) - 330 * 60_000);
}

async function seedGulmoharAskAi(prisma: Db, now: Date, ownerId: string) {
    await prisma.featureFlagOverride.upsert({
        where: {
            flagKey_organizationId: {
                flagKey: "ASK_AI",
                organizationId: GULMOHAR,
            },
        },
        update: { enabled: true },
        create: {
            id: N("flag", "ASK_AI"),
            flagKey: "ASK_AI",
            organizationId: GULMOHAR,
            enabled: true,
        },
    });

    // This week: today and the six days after it, where the salon is.
    const from = new Date(endOfLocalDay(now, ZONE).getTime() + 1 - DAY);
    const to = new Date(from.getTime() + 7 * DAY);
    const week = await prisma.booking.findMany({
        where: {
            organizationId: GULMOHAR,
            status: "CONFIRMED",
            startAt: { gte: from, lt: to },
        },
        orderBy: [{ startAt: "asc" }, { id: "asc" }],
        select: {
            id: true,
            startAt: true,
            timezone: true,
            bookerName: true,
            service: { select: { name: true } },
        },
    });
    if (week.length < 2) {
        throw new Error("[help shots] Gulmohar has under 2 bookings this week");
    }
    const days = new Map<string, number>();
    for (const b of week) {
        const day = b.startAt.toLocaleDateString("en-GB", {
            timeZone: ZONE,
            weekday: "long",
        });
        days.set(day, (days.get(day) ?? 0) + 1);
    }
    const [busiest, most] = Array.from(days).sort((a, b) => b[1] - a[1])[0];
    const shown = week.slice(0, 8);
    const bookings = {
        kind: "table",
        data: {
            title: "Bookings",
            columns: ["When", "Service", "Customer"],
            rows: shown.map((b) => [
                cardWhen(b.startAt, b.timezone, "h23"),
                b.service.name,
                b.bookerName ?? "",
            ]),
            hrefs: shown.map((b) => `/bookings/${b.id}`),
            ...(week.length > 8 ? { more: week.length - 8 } : {}),
            link: { label: "Open in Bookings", href: "/bookings" },
        },
    };

    // Two upcoming bookings by different people, a Priya first if there is one.
    const eleven = nextSaturday(now, 11);
    const noon = nextSaturday(now, 12);
    const named = week.filter(
        (b) =>
            b.bookerName &&
            b.startAt > now &&
            +b.startAt !== +eleven &&
            +b.startAt !== +noon,
    );
    const priya = named.find((b) => b.bookerName?.startsWith("Priya "));
    if (named.length === 0) {
        throw new Error("[help shots] Gulmohar has no upcoming booker");
    }
    const first = priya ?? named[0];
    const firstName = (b: (typeof week)[number]) =>
        (b.bookerName ?? "").split(" ")[0];
    const second = named.find((b) => firstName(b) !== firstName(first));
    if (!second) {
        throw new Error("[help shots] Gulmohar has no second upcoming booker");
    }

    const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
    const expiresAt = endOfLocalDay(now, ZONE);
    const checkIt =
        "Here it is to check. Nothing is saved until you confirm it.";
    const conversations: SeedAskConversation[] = [
        {
            id: N("aiconversation", "week"),
            title: "How many bookings this week?",
            at: ago(50),
            question: "How many bookings this week?",
            answer: `You have ${week.length} bookings this week, ${dayLabel(from, ZONE)} to ${dayLabel(new Date(to.getTime() - 1), ZONE)}. ${busiest} is the busiest, with ${most}.`,
            cards: [bookings],
        },
        {
            id: N("aiconversation", "move"),
            title: `Move ${firstName(first)}'s booking to Saturday 11 am`,
            at: ago(40),
            question: `Move ${firstName(first)}'s booking to Saturday 11 am`,
            answer: checkIt,
            move: {
                id: N("askaidraft", "move"),
                turnId: N("aiturn", "move"),
                bookingId: first.id,
                startsAt: eleven,
                status: "drafted",
                expiresAt,
            },
        },
        {
            id: N("aiconversation", "moved"),
            title: `Move ${firstName(second)}'s booking to Saturday 12 pm`,
            at: ago(30),
            question: `Move ${firstName(second)}'s booking to Saturday 12 pm`,
            answer: checkIt,
            move: {
                id: N("askaidraft", "moved"),
                turnId: N("aiturn", "moved"),
                bookingId: second.id,
                startsAt: noon,
                status: "confirmed",
                expiresAt,
            },
        },
    ];
    await writeAskConversations(prisma, GULMOHAR, ownerId, conversations);
}
