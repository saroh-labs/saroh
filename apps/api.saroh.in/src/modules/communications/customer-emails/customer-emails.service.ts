import {
    BadGatewayException,
    BadRequestException,
    ConflictException,
    ForbiddenException,
    HttpException,
    Inject,
    Injectable,
    NotFoundException,
    Optional,
} from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";
import { editionProfile } from "@saroh/edition";
import type { EmailDocument, EmailLook } from "@saroh/email-blocks";
import {
    emailLookSchema,
    parseBusinessDocument,
    renderEmail,
} from "@saroh/email-blocks";

import { sendCustomerEmailTest } from "../../../common/email";
import { prismaErrorCode } from "../../../common/prisma-errors";
import type { OrganizationContext } from "../../../common/types/organization-context";
import type { AuthUser } from "../../../common/types/store-context";
import { allows, authorize } from "../../organizations/organization-policy";
import type { WindowLimiter } from "../../rate-limits/shared-window";
import { SharedRateLimiter } from "../../rate-limits/shared-window";
import { emailReports } from "../email-events";
import { businessEmailBrand } from "../email-frame";
import { emailSender } from "../email-sender";
import { openCommsCredentials } from "../message-send.handler";
import { NoticeSettingsService } from "../notice-settings.service";
import type { CommsProviderFactory } from "../providers/provider.port";
import { COMMS_PROVIDER_FACTORY, sendable } from "../providers/provider.port";
import type { EditableMessage } from "./defaults";
import {
    defaultDocument,
    detailsWithSamples,
    isEditableMessage,
    lockedProblem,
    sampleDetails,
} from "./defaults";
import { readStoredDocument } from "./edited-words";
import type { EmailRowDef, MessageKey } from "./kinds";
import { asConnected, EMAIL_GROUPS } from "./kinds";
import { lookOnlyPreview } from "./look-only-preview";
import { emailReason } from "./reasons";
import {
    lastSentByTemplate,
    readOverview,
    readSends,
    readStops,
    templatesOf,
} from "./sends";

/** The largest document or Look saved, as JSON. */
export const MAX_SAVED_BYTES = 100_000;

export interface EmailRowView {
    key: string;
    label: string;
    goesWhen: string;
    /** Null: always on. */
    switch: { kind: string; on: boolean; canChange: boolean } | null;
    sentBy: "business" | "saroh";
    editable: boolean;
    /** What goes now: Saroh's words, or the business's published ones. */
    wording: "saroh" | "edited";
    lastEditedAt: Date | null;
    lastEditedBy: string | null;
    /** When it last went to a customer; null: not yet. */
    lastSentAt: Date | null;
}

/** A member a test can go to: verified addresses only. */
export interface TestAddress {
    userId: string;
    name: string | null;
    email: string;
    you: boolean;
}

export interface EmailListView {
    groups: { label: string; rows: EmailRowView[] }[];
    provider: { connected: boolean; key: string | null };
    canChange: boolean;
}

/** One row of Emails as listed, with what its switch reads. */
interface Listed {
    group: string;
    row: EmailRowDef;
    switch: EmailRowView["switch"];
    goesWhen: string;
}

/**
 * Emails (ADR-012, DEC-303, plan unit U7): the list of a business's
 * customer emails, each email's documents (draft and published), the Look,
 * and a test send.
 *
 * - Reading needs `message:read`; every write and the test `comms:manage`.
 * - Every query is the request's organization's; a row's key and a
 *   message's key are only looked up in the code's own registry.
 * - A row whose module is off is not there (DEC-057): 404 as a key that
 *   never existed.
 * - Saves name the revision they were made from; another save since is a
 *   409, so two people can't overwrite each other unseen.
 * - Stored documents are checked on every read; a broken one reads as none.
 */
@Injectable()
export class CustomerEmailsService {
    constructor(
        private readonly notices: NoticeSettingsService,
        @Inject(COMMS_PROVIDER_FACTORY)
        private readonly factory: CommsProviderFactory,
        // Not DI providers: per-instance defaults, replaced in tests.
        @Optional()
        // Shared across replicas (Redis): 3 a minute per person, 20 an hour
        // per business, so a test loop can't run up Saroh's sender.
        private readonly testLimiter: WindowLimiter = new SharedRateLimiter(
            "email-test-user",
            3,
            60_000,
        ),
        @Optional()
        private readonly sendSarohTest: typeof sendCustomerEmailTest = sendCustomerEmailTest,
        @Optional()
        private readonly businessTestLimiter: WindowLimiter = new SharedRateLimiter(
            "email-test-business",
            20,
            3_600_000,
        ),
    ) {}

    // ---- The list -------------------------------------------------------

    async list(ctx: OrganizationContext): Promise<EmailListView> {
        authorize(ctx, "message:read");
        const { listed, emailConnected, emailProvider } =
            await this.listed(ctx);
        const stored = await prisma.emailTemplate.findMany({
            where: { organizationId: ctx.organizationId },
            select: {
                kind: true,
                published: true,
                updatedAt: true,
                updatedByUserId: true,
            },
        });
        const userIds = [
            ...new Set(
                stored.flatMap((s) =>
                    s.updatedByUserId ? [s.updatedByUserId] : [],
                ),
            ),
        ];
        const users =
            userIds.length > 0
                ? await prisma.user.findMany({
                      where: { id: { in: userIds } },
                      select: { id: true, name: true },
                  })
                : [];
        const nameOf = new Map(users.map((u) => [u.id, u.name]));
        const lastSent = await lastSentByTemplate(ctx.organizationId, [
            ...new Set(listed.flatMap((l) => templatesOf(l.row))),
        ]);

        const groups: EmailListView["groups"] = [];
        for (const l of listed) {
            // A look-only message's saved words don't go (a sign-in code
            // with no email service), so they don't count as the row's.
            const keys = new Set<string>(
                l.row.messages.filter((m) => m.editable).map((m) => m.key),
            );
            const mine = stored.filter((s) => keys.has(s.kind));
            const last = mine.reduce<(typeof mine)[number] | null>(
                (a, b) => (a && a.updatedAt >= b.updatedAt ? a : b),
                null,
            );
            const view: EmailRowView = {
                key: l.row.key,
                label: l.row.label,
                goesWhen: l.goesWhen,
                switch: l.switch,
                sentBy:
                    l.row.key === "SIGN_IN_CODE" && !emailConnected
                        ? "saroh"
                        : "business",
                editable: l.row.messages.some((m) => m.editable),
                wording: mine.some((s) => s.published !== null)
                    ? "edited"
                    : "saroh",
                lastEditedAt: last?.updatedAt ?? null,
                lastEditedBy: last?.updatedByUserId
                    ? (nameOf.get(last.updatedByUserId) ?? null)
                    : null,
                lastSentAt: templatesOf(l.row).reduce<Date | null>((a, t) => {
                    const at = lastSent.get(t);
                    return at && (!a || at > a) ? at : a;
                }, null),
            };
            const group = groups.find((g) => g.label === l.group);
            if (group) group.rows.push(view);
            else groups.push({ label: l.group, rows: [view] });
        }
        return {
            groups,
            provider: { connected: emailConnected, key: emailProvider },
            canChange: allows(ctx, "comms:manage"),
        };
    }

    // ---- One email ------------------------------------------------------

    async detail(ctx: OrganizationContext, key: string) {
        authorize(ctx, "message:read");
        const row = await this.visibleRow(ctx, key);
        const [business, profile] = await Promise.all([
            prisma.organization.findUnique({
                where: { id: ctx.organizationId },
                select: { name: true },
            }),
            prisma.businessProfile.findUnique({
                where: { organizationId: ctx.organizationId },
                select: { timezone: true },
            }),
        ]);
        const sample = {
            business:
                business?.name.trim().replace(/^$/, "Your business") ??
                "Your business",
            currency: sampleCurrency(ctx),
            timeZone:
                profile?.timezone ??
                editionProfile(ctx.edition ?? "INDIA").defaultZone,
            now: new Date(),
        };
        // A switchable email: how many customers stopped it (DEC-305).
        const stopped = row.switch
            ? await prisma.emailStop.count({
                  where: {
                      organizationId: ctx.organizationId,
                      kind: row.switch,
                  },
              })
            : null;
        const stored = await prisma.emailTemplate.findMany({
            where: {
                organizationId: ctx.organizationId,
                kind: { in: row.messages.map((m) => m.key) },
            },
            select: {
                id: true,
                kind: true,
                draft: true,
                published: true,
                revision: true,
            },
        });
        return {
            key: row.key,
            label: row.label,
            messages: row.messages.map((m) => {
                const s = stored.find((x) => x.kind === m.key);
                return {
                    key: m.key,
                    label: m.label,
                    editable: m.editable,
                    details: isEditableMessage(m.key)
                        ? detailsWithSamples(
                              m.key,
                              sampleCurrency(ctx),
                              business?.name,
                          )
                        : m.details,
                    default: isEditableMessage(m.key)
                        ? defaultDocument(m.key)
                        : null,
                    // No document: today's words, sampled, to draw it.
                    preview: isEditableMessage(m.key)
                        ? null
                        : lookOnlyPreview(m.key, sample),
                    // Look-only (a sign-in code Saroh sends): what goes is
                    // Saroh's, whatever was saved while connected.
                    draft:
                        s && m.editable
                            ? readStoredDocument(s.id, s.draft)
                            : null,
                    published:
                        s && m.editable
                            ? readStoredDocument(s.id, s.published)
                            : null,
                    revision: s?.revision ?? 0,
                    // The footer line the send frames it with (design R1).
                    reason: emailReason(m.key, sample.business),
                };
            }),
            stopped,
            look: await this.lookView(ctx),
            canChange: allows(ctx, "comms:manage"),
        };
    }

    async saveDraft(
        ctx: OrganizationContext,
        key: string,
        messageKey: string,
        input: { doc: unknown; revision: number },
    ) {
        authorize(ctx, "comms:manage");
        const message = await this.editableMessage(ctx, key, messageKey);
        const doc = this.checkedDocument(message, input.doc);
        const organizationId = ctx.organizationId;
        const draft = doc as unknown as Prisma.InputJsonObject;
        if (input.revision === 0) {
            try {
                await prisma.emailTemplate.create({
                    data: {
                        organizationId,
                        kind: message,
                        draft,
                        revision: 1,
                        updatedByUserId: ctx.userId,
                    },
                });
            } catch (err) {
                if (prismaErrorCode(err) === "P2002") throw stale();
                throw err;
            }
        } else {
            const { count } = await prisma.emailTemplate.updateMany({
                where: {
                    organizationId,
                    kind: message,
                    revision: input.revision,
                },
                data: {
                    draft,
                    revision: { increment: 1 },
                    updatedByUserId: ctx.userId,
                },
            });
            if (count === 0) throw stale();
        }
        return this.detail(ctx, key);
    }

    /** The draft goes out from the next send on; sends already made keep their words. */
    async publish(ctx: OrganizationContext, key: string, messageKey: string) {
        authorize(ctx, "comms:manage");
        const message = await this.editableMessage(ctx, key, messageKey);
        const row = await this.storedRow(ctx.organizationId, message);
        if (!row) throw new ConflictException("There's nothing to publish.");
        const doc = this.checkedDocument(message, row.draft);
        await prisma.emailTemplate.update({
            where: { id: row.id },
            data: {
                published: doc,
                publishedAt: new Date(),
                updatedByUserId: ctx.userId,
            },
        });
        return this.detail(ctx, key);
    }

    /** The draft back to what is published (or to Saroh's words, with nothing published). */
    async discard(ctx: OrganizationContext, key: string, messageKey: string) {
        authorize(ctx, "comms:manage");
        const message = await this.editableMessage(ctx, key, messageKey);
        const row = await this.storedRow(ctx.organizationId, message);
        if (row?.published === null || row?.published === undefined) {
            await prisma.emailTemplate.deleteMany({
                where: { organizationId: ctx.organizationId, kind: message },
            });
        } else {
            await prisma.emailTemplate.update({
                where: { id: row.id },
                data: {
                    draft: row.published,
                    revision: { increment: 1 },
                    updatedByUserId: ctx.userId,
                },
            });
        }
        return this.detail(ctx, key);
    }

    /** Saroh's words again: the row goes. */
    async reset(ctx: OrganizationContext, key: string, messageKey: string) {
        authorize(ctx, "comms:manage");
        const message = await this.editableMessage(ctx, key, messageKey);
        await prisma.emailTemplate.deleteMany({
            where: { organizationId: ctx.organizationId, kind: message },
        });
        return this.detail(ctx, key);
    }

    // ---- What was sent --------------------------------------------------

    /** One email's recent sends, a page at a time (`readSends`). */
    async sends(ctx: OrganizationContext, key: string, cursor: string | null) {
        authorize(ctx, "message:read");
        const row = await this.visibleRow(ctx, key);
        return readSends(ctx.organizationId, row, cursor);
    }

    /**
     * Who stopped one switchable email (DEC-305), read-only: the customer's
     * stop wins. Addresses are customers' contact details, so without
     * `contact:read` only the count on the email's own page shows (`stops`
     * null). An always-on email has none to list.
     */
    async stops(ctx: OrganizationContext, key: string) {
        authorize(ctx, "message:read");
        const row = await this.visibleRow(ctx, key);
        if (!row.switch || !allows(ctx, "contact:read"))
            return { stops: null, more: 0 };
        return readStops(ctx.organizationId, row.switch);
    }

    /**
     * Emails › Overview: the last 30 days' sends in counts, the latest
     * bounces and failures (each with the email it is, to open), and
     * whether the email service reports deliveries back.
     */
    async overview(ctx: OrganizationContext) {
        authorize(ctx, "message:read");
        const [{ listed }, sent, providerRow, look] = await Promise.all([
            this.listed(ctx),
            readOverview(ctx.organizationId),
            prisma.communicationProvider.findUnique({
                where: {
                    organizationId_channel: {
                        organizationId: ctx.organizationId,
                        channel: "EMAIL",
                    },
                },
            }),
            prisma.emailLook.findUnique({
                where: { organizationId: ctx.organizationId },
                select: { published: true },
            }),
        ]);
        const rowOf = (template: string) =>
            listed.find((l) => l.row.messages.some((m) => m.key === template))
                ?.row ?? null;
        return {
            counts: sent.counts,
            problems: sent.problems.map(({ template, ...p }) => {
                const row = rowOf(template);
                return {
                    ...p,
                    email: row ? { key: row.key, label: row.label } : null,
                    message:
                        row?.messages.find((m) => m.key === template)?.label ??
                        null,
                };
            }),
            reports: emailReports(
                providerRow && sendable(providerRow) ? providerRow : null,
                ctx,
            ),
            /** The business has published a Look of its own (the first-run steps). */
            lookPublished: look?.published != null,
        };
    }

    // ---- The Look -------------------------------------------------------

    async look(ctx: OrganizationContext) {
        authorize(ctx, "message:read");
        return this.lookView(ctx);
    }

    async saveLookDraft(
        ctx: OrganizationContext,
        input: { look: unknown; revision: number },
    ) {
        authorize(ctx, "comms:manage");
        const look = checkedLook(input.look);
        const organizationId = ctx.organizationId;
        const draft = look as unknown as Prisma.InputJsonObject;
        if (input.revision === 0) {
            try {
                await prisma.emailLook.create({
                    data: {
                        organizationId,
                        draft,
                        revision: 1,
                        updatedByUserId: ctx.userId,
                    },
                });
            } catch (err) {
                if (prismaErrorCode(err) === "P2002") throw stale();
                throw err;
            }
        } else {
            const { count } = await prisma.emailLook.updateMany({
                where: { organizationId, revision: input.revision },
                data: {
                    draft,
                    revision: { increment: 1 },
                    updatedByUserId: ctx.userId,
                },
            });
            if (count === 0) throw stale();
        }
        return this.lookView(ctx);
    }

    async publishLook(ctx: OrganizationContext) {
        authorize(ctx, "comms:manage");
        const row = await prisma.emailLook.findUnique({
            where: { organizationId: ctx.organizationId },
            select: { id: true, draft: true },
        });
        if (!row) throw new ConflictException("There's nothing to publish.");
        const look = checkedLook(row.draft);
        await prisma.emailLook.update({
            where: { id: row.id },
            data: {
                published: look,
                publishedAt: new Date(),
                updatedByUserId: ctx.userId,
            },
        });
        return this.lookView(ctx);
    }

    /** The website's look again: the row goes. */
    async resetLook(ctx: OrganizationContext) {
        authorize(ctx, "comms:manage");
        await prisma.emailLook.deleteMany({
            where: { organizationId: ctx.organizationId },
        });
        return this.lookView(ctx);
    }

    // ---- Test send ------------------------------------------------------

    /** The members of this business a test can go to: verified addresses only. */
    async testAddresses(ctx: OrganizationContext): Promise<TestAddress[]> {
        authorize(ctx, "comms:manage");
        const members = await prisma.membership.findMany({
            where: {
                organizationId: ctx.organizationId,
                user: { emailVerified: true },
            },
            select: {
                user: { select: { id: true, name: true, email: true } },
            },
            orderBy: { createdAt: "asc" },
            take: 200,
        });
        return members
            .map(({ user: u }) => ({
                userId: u.id,
                name: u.name,
                email: u.email,
                you: u.id === ctx.userId,
            }))
            .sort((a, b) => Number(b.you) - Number(a.you));
    }

    /**
     * The draft (else the published words, else Saroh's), with sample
     * details and the draft Look, to the signed-in person's own verified
     * address, or another member's of this business (`memberUserId`), never
     * an address from the request (DEC-011). Through the business's own
     * email service when it has one, so they see what their customers will;
     * else from Saroh's identity sender. A few a minute per sender.
     */
    async sendTest(
        ctx: OrganizationContext,
        user: AuthUser,
        key: string,
        messageKey: string,
        memberUserId?: string,
    ): Promise<{ sentTo: string; via: "business" | "saroh" }> {
        authorize(ctx, "comms:manage");
        const message = await this.editableMessage(ctx, key, messageKey);
        if (!user.emailVerified) {
            throw new ForbiddenException(
                "Verify your email address before sending a test.",
            );
        }
        if (!(await this.testLimiter.take(user.id))) {
            throw new HttpException(
                "Too many test emails. Try again in a minute.",
                429,
            );
        }
        if (!(await this.businessTestLimiter.take(ctx.organizationId))) {
            throw new HttpException(
                "This business has sent a lot of test emails this hour. Try again later.",
                429,
            );
        }
        const to = await this.testRecipient(ctx, user, memberUserId);

        const organizationId = ctx.organizationId;
        const [row, savedLook, framing, providerRow] = await Promise.all([
            this.storedRow(organizationId, message),
            prisma.emailLook.findUnique({
                where: { organizationId },
                select: { draft: true, published: true },
            }),
            businessEmailBrand(prisma, organizationId, { savedLook: false }),
            prisma.communicationProvider.findUnique({
                where: {
                    organizationId_channel: {
                        organizationId,
                        channel: "EMAIL",
                    },
                },
            }),
        ]);
        const doc: EmailDocument =
            (row &&
                (readStoredDocument(row.id, row.draft) ??
                    readStoredDocument(row.id, row.published))) ??
            defaultDocument(message);
        const look: EmailLook =
            parsedLook(savedLook?.draft) ??
            parsedLook(savedLook?.published) ??
            framing.look;
        const reason = emailReason(message, framing.brand.name);
        const out = renderEmail({
            look,
            brand: framing.brand,
            doc,
            ...(reason ? { reason } : {}),
            details: sampleDetails(
                message,
                sampleCurrency(ctx),
                framing.brand.name,
            ),
        });

        if (providerRow && sendable(providerRow)) {
            const sender = await emailSender(organizationId);
            try {
                await this.factory.get("EMAIL", providerRow.provider).send({
                    to,
                    from: providerRow.fromAddress ?? undefined,
                    ...(sender.fromName ? { fromName: sender.fromName } : {}),
                    ...(sender.replyTo ? { replyTo: sender.replyTo } : {}),
                    subject: `[Test] ${out.subject}`,
                    body: out.html,
                    text: out.text,
                    credentials: openCommsCredentials(providerRow),
                });
            } catch {
                // The adapter's error is sanitised already; say it plainly.
                throw new BadGatewayException(
                    "Your email service didn't take the test. Check it in Settings › Integrations.",
                );
            }
            return { sentTo: redactEmail(to), via: "business" };
        }
        await this.sendSarohTest(to, out, ctx.edition ?? "INDIA");
        return { sentTo: redactEmail(to), via: "saroh" };
    }

    // ---- Helpers --------------------------------------------------------

    /** The sender's own address, or a verified member's of this business. */
    private async testRecipient(
        ctx: OrganizationContext,
        user: AuthUser,
        memberUserId?: string,
    ): Promise<string> {
        if (!memberUserId || memberUserId === user.id) return user.email;
        const member = await prisma.membership.findUnique({
            where: {
                organizationId_userId: {
                    organizationId: ctx.organizationId,
                    userId: memberUserId,
                },
            },
            select: { user: { select: { email: true, emailVerified: true } } },
        });
        if (!member) {
            throw new NotFoundException("That person isn't in this business.");
        }
        if (!member.user.emailVerified) {
            throw new ForbiddenException(
                "They haven't verified their email address yet. Pick someone else.",
            );
        }
        return member.user.email;
    }

    /** The rows this business sees, with their switches, in the list's order. */
    private async listed(ctx: OrganizationContext): Promise<{
        listed: Listed[];
        emailConnected: boolean;
        emailProvider: string | null;
    }> {
        const settings = await this.notices.read(ctx);
        const modules = new Map<string, boolean>();
        const moduleOn = async (m: NonNullable<EmailRowDef["module"]>) => {
            if (!modules.has(m))
                modules.set(m, await this.notices.moduleOn(ctx, m));
            return modules.get(m) === true;
        };
        const listed: Listed[] = [];
        for (const group of EMAIL_GROUPS) {
            for (const row of group.rows) {
                if (row.switch) {
                    // Not in the switches: its module is off (DEC-057).
                    const n = settings.notices.find(
                        (x) => x.kind === row.switch,
                    );
                    if (!n) continue;
                    listed.push({
                        group: group.label,
                        row: asConnected(row, settings.emailConnected),
                        goesWhen: n.says,
                        switch: {
                            kind: n.kind,
                            on: n.on,
                            canChange: n.offered && settings.canChange,
                        },
                    });
                } else if (!row.module || (await moduleOn(row.module))) {
                    listed.push({
                        group: group.label,
                        row: asConnected(row, settings.emailConnected),
                        goesWhen: row.goesWhen,
                        switch: null,
                    });
                }
            }
        }
        return {
            listed,
            emailConnected: settings.emailConnected,
            emailProvider: settings.emailProvider,
        };
    }

    private async visibleRow(
        ctx: OrganizationContext,
        key: string,
    ): Promise<EmailRowDef> {
        const { listed } = await this.listed(ctx);
        const found = listed.find((l) => l.row.key === key);
        if (!found)
            throw new NotFoundException(
                "That email isn't one this business sends.",
            );
        return found.row;
    }

    /** A message of a listed row whose words can be edited now. */
    private async editableMessage(
        ctx: OrganizationContext,
        key: string,
        messageKey: string,
    ): Promise<EditableMessage> {
        const row = await this.visibleRow(ctx, key);
        const m = row.messages.find(
            (x) => x.key === (messageKey as MessageKey),
        );
        if (!m)
            throw new NotFoundException("That email isn't part of this one.");
        if (!m.editable || !isEditableMessage(m.key)) {
            throw new BadRequestException(
                "This email's words can't be changed yet.",
            );
        }
        return m.key;
    }

    private storedRow(organizationId: string, kind: EditableMessage) {
        return prisma.emailTemplate.findUnique({
            where: { organizationId_kind: { organizationId, kind } },
            select: { id: true, draft: true, published: true, revision: true },
        });
    }

    /** A business's document for `message`, or 400 in words. */
    private checkedDocument(
        message: EditableMessage,
        input: unknown,
    ): EmailDocument {
        if (JSON.stringify(input ?? null).length > MAX_SAVED_BYTES) {
            throw new BadRequestException("This email is too long to save.");
        }
        let doc: EmailDocument;
        try {
            doc = parseBusinessDocument(input);
        } catch {
            throw new BadRequestException(
                "This email can't be saved as it is.",
            );
        }
        // `{{…}}` is Saroh's send-time fill-in (secret links); typed by a
        // business it would stop the email going, so it's refused here.
        if (JSON.stringify(doc).includes("{{")) {
            throw new BadRequestException(
                "Remove the {{ }} from this email. Use a detail chip instead.",
            );
        }
        const problem = lockedProblem(message, doc);
        if (problem) throw new BadRequestException(problem);
        return doc;
    }

    private async lookView(ctx: OrganizationContext) {
        const [row, framing] = await Promise.all([
            prisma.emailLook.findUnique({
                where: { organizationId: ctx.organizationId },
                select: { draft: true, published: true, revision: true },
            }),
            businessEmailBrand(prisma, ctx.organizationId, {
                savedLook: false,
            }),
        ]);
        return {
            // Whose emails these are (name, logo, footer lines): the
            // editor draws its preview with them, as a send frames them.
            brand: framing.brand,
            default: framing.look,
            draft: parsedLook(row?.draft),
            published: parsedLook(row?.published),
            revision: row?.revision ?? 0,
        };
    }
}

/**
 * The currency a sample amount is worded in. shortcut: the edition's, not
 * the business's own (`businessCurrency`); switch when a Global business
 * may bill in another currency.
 */
function sampleCurrency(ctx: OrganizationContext): string {
    return editionProfile(ctx.edition ?? "INDIA").sarohPlanMoney.currency;
}

function stale(): ConflictException {
    return new ConflictException(
        "Someone else changed this since you opened it. Reload to see their changes.",
    );
}

function parsedLook(json: unknown): EmailLook | null {
    if (json === null || json === undefined) return null;
    const r = emailLookSchema.safeParse(json);
    return r.success ? r.data : null;
}

/** A Look the business may save, or 400 in words. */
export function checkedLook(input: unknown): EmailLook {
    if (JSON.stringify(input ?? null).length > MAX_SAVED_BYTES) {
        throw new BadRequestException("This look is too large to save.");
    }
    const r = emailLookSchema.safeParse(input);
    if (!r.success)
        throw new BadRequestException("This look can't be saved as it is.");
    return r.data;
}

/** `ada@example.com` → `a***@example.com`, as the self-test answers. */
function redactEmail(email: string): string {
    const at = email.indexOf("@");
    return at <= 0 ? "***" : `${email[0]}***${email.slice(at)}`;
}
