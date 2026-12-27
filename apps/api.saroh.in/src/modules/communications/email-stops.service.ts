import {
    HttpException,
    Injectable,
    NotFoundException,
    Optional,
    ServiceUnavailableException,
} from "@nestjs/common";
import { prisma, runInOrgContext } from "@saroh/database";

import type { WindowLimiter } from "../rate-limits/shared-window";
import { SharedRateLimiter } from "../rate-limits/shared-window";
import { parseSiteStyle, siteStyleVariables } from "../sites/site-style";
import type { StopKind } from "./email-stop";
import {
    emailStopSecrets,
    readStopToken,
    stopAddress,
    stopAddresses,
} from "./email-stop";

/** What a customer calls each switchable kind: "Stop ‹these› from ‹business›?" */
export const STOP_WORDS: Record<StopKind, string> = {
    RENEWAL_INVOICE: "renewal invoice emails",
    AUTOPAY_FAILED: "failed autopay emails",
    MEMBERSHIP: "membership emails",
    REFUND: "refund emails",
    TEAM_REPLY: "reply emails",
    ENQUIRY_REPLY: "enquiry emails",
    ORDER_DELIVERY: "delivery update emails",
    COURSE: "course emails",
    PACK_CREDITS: "class pack emails",
    BACK_IN_STOCK: "back-in-stock emails",
    OVERDUE_REMINDERS: "overdue reminder emails",
    REMINDER_DAY_BEFORE: "reminder emails",
    REMINDER_SOON: "reminder emails",
    CHECK_IN: "emails after a check-in",
};

/** What the stop page needs, and nothing more: never the address. */
export interface EmailStopView {
    business: string;
    /** "back-in-stock emails" */
    emails: string;
    stopped: boolean;
    /** The business's site theme, as `--site-*` variables; null for defaults. */
    theme: Record<string, string> | null;
}

/** Hits per link per window: a known link can't be hammered. */
const HITS_PER_WINDOW = 20;
const WINDOW_MS = 10 * 60 * 1000;

/**
 * A customer's stop for one kind of switchable email (DEC-305), with no
 * session: everything hangs on the signed token. The business, the address
 * and the kind come from the token and the message it names, never from
 * the request. GET only reads; POST stops (RFC 8058 one-click, so it takes
 * any body and asks nothing else); DELETE is the page's Undo.
 */
@Injectable()
export class EmailStopsService {
    constructor(
        @Optional()
        private readonly limiter: WindowLimiter = new SharedRateLimiter(
            "email-stop",
            HITS_PER_WINDOW,
            WINDOW_MS,
        ),
    ) {}

    async read(token: string): Promise<EmailStopView> {
        const t = await this.open(token);
        return runInOrgContext(t.organizationId, async () => {
            const [org, site, row] = await Promise.all([
                prisma.organization.findUnique({
                    where: { id: t.organizationId },
                    select: { name: true },
                }),
                prisma.site.findFirst({
                    where: {
                        organizationId: t.organizationId,
                        deletedAt: null,
                        currentPublicationId: { not: null },
                    },
                    orderBy: { createdAt: "asc" },
                    select: { style: true },
                }),
                this.row(t),
            ]);
            return {
                business:
                    org?.name.trim().replace(/^$/, "this business") ??
                    "this business",
                emails: STOP_WORDS[t.kind],
                stopped: row !== null,
                theme: site
                    ? siteStyleVariables(parseSiteStyle(site.style))
                    : null,
            };
        });
    }

    async stop(token: string): Promise<{ stopped: true }> {
        const t = await this.open(token);
        await runInOrgContext(t.organizationId, () =>
            prisma.emailStop.createMany({
                data: [
                    {
                        organizationId: t.organizationId,
                        address: t.address,
                        kind: t.kind,
                    },
                ],
                skipDuplicates: true,
            }),
        );
        return { stopped: true };
    }

    async undo(token: string): Promise<{ stopped: false }> {
        const t = await this.open(token);
        await runInOrgContext(t.organizationId, () =>
            prisma.emailStop.deleteMany({
                where: {
                    organizationId: t.organizationId,
                    address: { in: stopAddresses(t.organizationId, t.address) },
                    kind: t.kind,
                },
            }),
        );
        return { stopped: false };
    }

    private row(t: { organizationId: string; address: string; kind: string }) {
        return prisma.emailStop.findFirst({
            where: {
                organizationId: t.organizationId,
                address: { in: stopAddresses(t.organizationId, t.address) },
                kind: t.kind,
            },
            select: { id: true },
        });
    }

    /** The token checked, limited, and its message's address; 404 otherwise. */
    private async open(token: string): Promise<{
        organizationId: string;
        kind: StopKind;
        address: string;
    }> {
        const secrets = emailStopSecrets();
        if (secrets.length === 0) throw new ServiceUnavailableException();
        const parts =
            secrets
                .map((secret) => readStopToken(secret, token))
                .find((p) => p !== null) ?? null;
        if (!parts) throw new NotFoundException();
        if (!(await this.limiter.take(parts.messageId))) {
            throw new HttpException("Too many tries. Wait a few minutes.", 429);
        }
        const message = await runInOrgContext(parts.organizationId, () =>
            prisma.message.findFirst({
                where: {
                    id: parts.messageId,
                    organizationId: parts.organizationId,
                    channel: "EMAIL",
                },
                select: { toAddress: true },
            }),
        );
        if (!message) throw new NotFoundException();
        return {
            organizationId: parts.organizationId,
            kind: parts.kind,
            address: stopAddress(message.toAddress),
        };
    }
}
