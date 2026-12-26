import { randomInt } from "node:crypto";

import {
    BadGatewayException,
    ConflictException,
    Inject,
    Injectable,
    Logger,
    NotFoundException,
    ServiceUnavailableException,
} from "@nestjs/common";
import type { MessageChannel } from "@saroh/database";
import { prisma } from "@saroh/database";

import { encryptWithKey } from "../../../common/crypto";
import { prismaErrorCode } from "../../../common/prisma-errors";
import type { OrganizationContext } from "../../../common/types/organization-context";
import { env } from "../../../env";
import { assertNotDemo } from "../../organizations/organization-lifecycle.gate";
import { allows, authorize } from "../../organizations/organization-policy";
import { SocialMetaError } from "../../social/meta/social-meta.port";
import type { WaGraphPort } from "../meta/wa-graph.port";
import { WA_GRAPH } from "../meta/wa-graph.port";
import { channelTokenKey } from "../sealing";
import { settingsOf } from "../webchat/webchat";
import type { WebchatView } from "../webchat/webchat.service";
import { webchatOn } from "../webchat/webchat.service";
import type { ConnectWhatsAppDto, ManualWhatsAppDto } from "./dto";

/** A connected WhatsApp number as the app shows it (WA1, WA10). */
export interface WhatsAppChannelView {
    status: "CONNECTED" | "ATTENTION";
    /** "+91 98765 43210", as Meta shows it. */
    address: string | null;
    name: string | null;
    coexistence: boolean;
    currency: string | null;
    /** GREEN | YELLOW | RED | UNKNOWN, as Meta last said. */
    quality: string | null;
    /** TIER_250 … UNLIMITED. */
    messagingLimit: string | null;
    /** The WhatsApp Business Account, for WhatsApp Manager's links. */
    accountId: string | null;
    connectedAt: string;
}

export interface ChannelsView {
    whatsapp: WhatsAppChannelView | null;
    /** Website chat (WA13): on or off, and its words. */
    /** Null while Website chat's release switch is off: the row is hidden. */
    webchat: WebchatView | null;
    /** `comms:manage`: may connect and disconnect. */
    canManage: boolean;
    /** How a number can be connected on this instance. */
    connect: { signup: boolean; manual: boolean };
}

const META_REFUSED =
    "WhatsApp didn't accept the connection. Try again in a minute; if it keeps happening, start again from Continue with Facebook.";

/** Embedded Signup's two public ids, or null while either is unset. */
function signupConfig(): { appId: string; configId: string } | null {
    return env.META_APP_ID && env.META_APP_SECRET && env.META_ES_CONFIG_ID
        ? { appId: env.META_APP_ID, configId: env.META_ES_CONFIG_ID }
        : null;
}

/**
 * Connecting a business's own WhatsApp number (DEC-306, U2): Embedded
 * Signup's code exchanged for the business's token, Saroh's app subscribed
 * to the account, the number registered unless the Business app keeps it
 * (coexistence), and what Meta says of it kept on one `MessageChannel`.
 * Disconnecting drops the token and the number's routing, never a
 * conversation.
 */
@Injectable()
export class WhatsAppConnectService {
    private readonly logger = new Logger(WhatsAppConnectService.name);

    constructor(@Inject(WA_GRAPH) private readonly graph: WaGraphPort) {}

    signupConfig(ctx: OrganizationContext): {
        appId: string;
        configId: string;
    } {
        authorize(ctx, "message:read");
        const config = signupConfig();
        if (!config) {
            throw new ServiceUnavailableException(
                "Connecting WhatsApp isn't set up on this Saroh yet.",
            );
        }
        return config;
    }

    async channels(ctx: OrganizationContext): Promise<ChannelsView> {
        authorize(ctx, "message:read");
        const [row, chat, chatReleased] = await Promise.all([
            prisma.messageChannel.findUnique({
                where: {
                    organizationId_kind: {
                        organizationId: ctx.organizationId,
                        kind: "WHATSAPP",
                    },
                },
            }),
            prisma.messageChannel.findUnique({
                where: {
                    organizationId_kind: {
                        organizationId: ctx.organizationId,
                        kind: "WEBCHAT",
                    },
                },
                select: { status: true, settings: true },
            }),
            webchatOn(ctx.organizationId),
        ]);
        return {
            whatsapp: row && row.status !== "DISCONNECTED" ? view(row) : null,
            webchat: chatReleased
                ? {
                      on: chat?.status === "CONNECTED",
                      ...settingsOf(chat?.settings),
                  }
                : null,
            canManage: allows(ctx, "comms:manage"),
            connect: {
                signup: signupConfig() !== null,
                manual: env.MESSAGES_MANUAL_CONNECT === "1",
            },
        };
    }

    async connect(
        ctx: OrganizationContext,
        dto: ConnectWhatsAppDto,
    ): Promise<WhatsAppChannelView> {
        authorize(ctx, "comms:manage");
        if (!signupConfig()) {
            throw new ServiceUnavailableException(
                "Connecting WhatsApp isn't set up on this Saroh yet.",
            );
        }
        await assertNotDemo(ctx.organizationId);
        const token = await this.meta("exchangeCode", () =>
            this.graph.exchangeCode(dto.code),
        ).then((r) => r.token);
        return this.link(ctx, {
            token,
            wabaId: dto.wabaId,
            phoneNumberId: dto.phoneNumberId,
            coexistence: dto.coexistence === true,
            register: true,
        });
    }

    async manual(
        ctx: OrganizationContext,
        dto: ManualWhatsAppDto,
    ): Promise<WhatsAppChannelView> {
        authorize(ctx, "comms:manage");
        // Developer only: a 404, as if the route weren't there.
        if (env.MESSAGES_MANUAL_CONNECT !== "1") throw new NotFoundException();
        await assertNotDemo(ctx.organizationId);
        // A pasted number is one already on the Cloud API: never registered here.
        return this.link(ctx, { ...dto, coexistence: false, register: false });
    }

    async disconnect(ctx: OrganizationContext): Promise<{ ok: true }> {
        authorize(ctx, "comms:manage");
        const { count } = await prisma.messageChannel.updateMany({
            where: {
                organizationId: ctx.organizationId,
                kind: "WHATSAPP",
                status: { not: "DISCONNECTED" },
            },
            data: {
                status: "DISCONNECTED",
                // The number's routing goes, so another business may connect
                // it; the address and name stay for the history.
                externalId: null,
                tokenCiphertext: null,
                tokenIv: null,
                tokenAuthTag: null,
            },
        });
        if (count === 0)
            throw new NotFoundException("No WhatsApp number is connected.");
        return { ok: true };
    }

    private async link(
        ctx: OrganizationContext,
        input: {
            token: string;
            wabaId: string;
            phoneNumberId: string;
            coexistence: boolean;
            register: boolean;
        },
    ): Promise<WhatsAppChannelView> {
        const { token, wabaId, phoneNumberId } = input;
        await this.meta("subscribeApp", () =>
            this.graph.subscribeApp(wabaId, token),
        );
        const number = await this.meta("readNumber", () =>
            this.graph.readNumber(phoneNumberId, token),
        );
        const coexistence = input.coexistence || number.coexistence;
        if (input.register && !coexistence) {
            // shortcut: the PIN isn't kept; the business resets two-step
            // verification in WhatsApp Manager if Meta ever asks for it.
            const pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
            await this.meta("registerNumber", () =>
                this.graph.registerNumber(phoneNumberId, pin, token),
            );
        }
        const account = await this.meta("readAccount", () =>
            this.graph.readAccount(wabaId, token),
        );
        const sealed = encryptWithKey(token, channelTokenKey());
        const data = {
            externalId: phoneNumberId,
            accountId: wabaId,
            name: number.verifiedName ?? account.name,
            address: number.displayPhoneNumber || null,
            status: "CONNECTED" as const,
            coexistence,
            currency: account.currency,
            health: {
                quality: number.qualityRating,
                messagingLimit: number.messagingLimit,
            },
            tokenCiphertext: sealed.ciphertext,
            tokenIv: sealed.iv,
            tokenAuthTag: sealed.authTag,
            connectedByUserId: ctx.userId,
        };
        try {
            const row = await prisma.messageChannel.upsert({
                where: {
                    organizationId_kind: {
                        organizationId: ctx.organizationId,
                        kind: "WHATSAPP",
                    },
                },
                create: {
                    organizationId: ctx.organizationId,
                    kind: "WHATSAPP",
                    ...data,
                },
                update: data,
            });
            return view(row);
        } catch (error) {
            if (prismaErrorCode(error) === "P2002") {
                throw new ConflictException(
                    "This WhatsApp number is connected to another business on Saroh. Disconnect it there first.",
                );
            }
            throw error;
        }
    }

    /** One Graph call; Meta's refusal is a 502 with plain words, its codes only in the log. */
    private async meta<T>(step: string, call: () => Promise<T>): Promise<T> {
        try {
            return await call();
        } catch (error) {
            if (error instanceof SocialMetaError) {
                this.logger.warn(
                    `whatsapp_connect_failed step=${step} kind=${error.kind} ${error.detail}`,
                );
                throw new BadGatewayException(META_REFUSED);
            }
            throw error;
        }
    }
}

function view(row: MessageChannel): WhatsAppChannelView {
    const health = (row.health ?? {}) as {
        quality?: string | null;
        messagingLimit?: string | null;
    };
    return {
        status: row.status === "ATTENTION" ? "ATTENTION" : "CONNECTED",
        address: row.address,
        name: row.name,
        coexistence: row.coexistence,
        currency: row.currency,
        quality: health.quality ?? null,
        messagingLimit: health.messagingLimit ?? null,
        accountId: row.accountId,
        connectedAt: row.updatedAt.toISOString(),
    };
}
