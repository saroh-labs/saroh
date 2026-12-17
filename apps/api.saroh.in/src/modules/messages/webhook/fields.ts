import type { FieldChange } from "./field-change";
import { applyMessages, applyUserPreferences } from "./messages-field";

import {
    templateCategoryUpdate,
    templateComponentsUpdate,
    templateQualityUpdate,
    templateStatusUpdate,
} from "../templates/template-fields";

export type { FieldChange } from "./field-change";

export type FieldHandler = (change: FieldChange) => Promise<void>;

const noop: FieldHandler = () => Promise.resolve();

/**
 * What a business's WhatsApp webhook change does, by its `field` (DEC-306).
 * Every field Saroh's app subscribes to has an entry, so a new one can't
 * arrive unhandled; each is a no-op until its unit builds it (U1 inbound
 * and statuses, U3 templates, U9 health and coexistence).
 */
export const FIELD_HANDLERS: Readonly<Record<string, FieldHandler>> = {
    messages: (change) => applyMessages(change),
    message_template_status_update: templateStatusUpdate,
    message_template_quality_update: templateQualityUpdate,
    template_category_update: templateCategoryUpdate,
    message_template_components_update: templateComponentsUpdate,
    phone_number_quality_update: noop,
    phone_number_name_update: noop,
    account_update: noop,
    account_review_update: noop,
    account_alerts: noop,
    user_preferences: (change) => applyUserPreferences(change),
    history: noop,
    smb_message_echoes: noop,
    smb_app_state_sync: noop,
};
