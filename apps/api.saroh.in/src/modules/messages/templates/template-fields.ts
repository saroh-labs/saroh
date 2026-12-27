import { Logger } from "@nestjs/common";
import type { Prisma } from "@saroh/database";
import { prisma } from "@saroh/database";

/**
 * Meta's template webhooks for a business's WhatsApp (WA3, DEC-306):
 * status, quality, category and components changes, applied to the
 * `WhatsAppTemplate` Meta names. A template Saroh doesn't hold yet (made
 * in Meta's tools, not synced) is left for the next sync.
 */

const logger = new Logger("WaTemplateFields");

/** A webhook change as `webhook/fields.ts` hands it over (its `FieldChange`). */
interface FieldChange {
    organizationId: string;
    channelId: string;
    value: unknown;
}

/** Meta pauses a template that people block: 3 hours the first time, 6 the second. */
const PAUSE_HOURS: Record<string, number> = {
    FIRST_PAUSE: 3,
    SECOND_PAUSE: 6,
};
const DEFAULT_PAUSE_HOURS = 3;

type Value = Record<string, unknown>;

const str = (v: unknown): string | null =>
    typeof v === "string" && v !== ""
        ? v
        : typeof v === "number"
          ? String(v)
          : null;

async function findTemplate(change: FieldChange, value: Value) {
    const metaId = str(value.message_template_id);
    const name = str(value.message_template_name);
    const language = str(value.message_template_language);
    const or: Prisma.WhatsAppTemplateWhereInput[] = [];
    if (metaId) or.push({ metaId });
    if (name && language) or.push({ name, language });
    if (!or.length) return null;
    const t = await prisma.whatsAppTemplate.findFirst({
        where: {
            organizationId: change.organizationId,
            channelId: change.channelId,
            OR: or,
        },
    });
    if (!t) logger.log("wa_template_unknown: left for the next sync");
    return t;
}

const asValue = (v: unknown): Value =>
    v && typeof v === "object" ? (v as Value) : {};

/** `message_template_status_update`: approved, rejected, paused, disabled, reinstated, …. */
export async function templateStatusUpdate(change: FieldChange): Promise<void> {
    const value = asValue(change.value);
    const event = str(value.event);
    const t = await findTemplate(change, value);
    if (!t || !event) return;
    const reason = str(value.reason);
    const info = asValue(value.other_info);
    const data: Prisma.WhatsAppTemplateUpdateInput = {};
    if (event === "PAUSED") {
        const hours = PAUSE_HOURS[str(info.title) ?? ""] ?? DEFAULT_PAUSE_HOURS;
        data.status = "PAUSED";
        data.pausedUntil = new Date(Date.now() + hours * 3_600_000);
    } else if (event === "REINSTATED" || event === "UNPAUSED") {
        data.status = "APPROVED";
        data.pausedUntil = null;
    } else {
        data.status = event;
        data.pausedUntil = null;
    }
    data.rejectedReason =
        event === "REJECTED" && reason && reason !== "NONE" ? reason : null;
    await prisma.whatsAppTemplate.update({ where: { id: t.id }, data });
}

/** `message_template_quality_update`: GREEN, YELLOW, RED or UNKNOWN. */
export async function templateQualityUpdate(
    change: FieldChange,
): Promise<void> {
    const value = asValue(change.value);
    const quality = str(value.new_quality_score);
    const t = await findTemplate(change, value);
    if (!t || !quality) return;
    await prisma.whatsAppTemplate.update({
        where: { id: t.id },
        data: { quality },
    });
}

/**
 * `template_category_update`: Meta moved it (a utility template it now
 * counts as marketing). The old category is kept so the list can say so.
 * An advance notice (only `correct_category`) changes nothing yet.
 */
export async function templateCategoryUpdate(
    change: FieldChange,
): Promise<void> {
    const value = asValue(change.value);
    const next = str(value.new_category);
    const t = await findTemplate(change, value);
    if (!t || !next || next === t.category) return;
    await prisma.whatsAppTemplate.update({
        where: { id: t.id },
        data: {
            category: next,
            previousCategory: str(value.previous_category) ?? t.category,
        },
    });
}

/** `message_template_components_update`: its words changed (edited in Meta's tools). */
export async function templateComponentsUpdate(
    change: FieldChange,
): Promise<void> {
    const value = asValue(change.value);
    const t = await findTemplate(change, value);
    if (!t) return;
    const body = str(value.message_template_element);
    const title = str(value.message_template_title);
    const footer = str(value.message_template_footer);
    const given = Array.isArray(value.message_template_buttons)
        ? (value.message_template_buttons as Value[])
        : null;
    const old = (Array.isArray(t.components) ? t.components : []) as Value[];
    const keep = (type: string) => old.find((c) => c.type === type);
    const components: Value[] = [];
    const header = keep("HEADER");
    if (title)
        components.push({
            ...header,
            type: "HEADER",
            format: "TEXT",
            text: title,
        });
    else if (header) components.push(header);
    const oldBody = keep("BODY");
    components.push(
        body
            ? { ...oldBody, type: "BODY", text: body }
            : (oldBody ?? { type: "BODY", text: "" }),
    );
    const oldFooter = keep("FOOTER");
    if (footer) components.push({ type: "FOOTER", text: footer });
    else if (oldFooter) components.push(oldFooter);
    if (given) {
        components.push({
            type: "BUTTONS",
            buttons: given.map((b) => ({
                type: str(b.message_template_button_type) ?? "QUICK_REPLY",
                text: str(b.message_template_button_text) ?? "",
                ...(str(b.message_template_button_url)
                    ? { url: str(b.message_template_button_url) }
                    : {}),
                ...(str(b.message_template_button_phone_number)
                    ? {
                          phone_number: str(
                              b.message_template_button_phone_number,
                          ),
                      }
                    : {}),
            })),
        });
    } else {
        const oldButtons = keep("BUTTONS");
        if (oldButtons) components.push(oldButtons);
    }
    await prisma.whatsAppTemplate.update({
        where: { id: t.id },
        data: { components: components as Prisma.InputJsonValue },
    });
}
