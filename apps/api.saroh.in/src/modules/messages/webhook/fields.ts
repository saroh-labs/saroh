/**
 * What a business's WhatsApp webhook change does, by its `field` (DEC-306).
 * Every field Saroh's app subscribes to has an entry, so a new one can't
 * arrive unhandled; each is a no-op until its unit builds it (U1 inbound
 * and statuses, U3 templates, U9 health and coexistence).
 */
export interface FieldChange {
    organizationId: string;
    channelId: string;
    /** The change's `value`, as Meta sent it. */
    value: unknown;
}

export type FieldHandler = (change: FieldChange) => Promise<void>;

const noop: FieldHandler = () => Promise.resolve();

export const FIELD_HANDLERS: Readonly<Record<string, FieldHandler>> = {
    messages: noop,
    message_template_status_update: noop,
    message_template_quality_update: noop,
    template_category_update: noop,
    message_template_components_update: noop,
    phone_number_quality_update: noop,
    phone_number_name_update: noop,
    account_update: noop,
    account_review_update: noop,
    account_alerts: noop,
    user_preferences: noop,
    history: noop,
    smb_message_echoes: noop,
    smb_app_state_sync: noop,
};
