import {
    applyEchoes,
    applyHistory,
    applyStateSync,
} from "../health/coexistence-fields";
import {
    accountAlerts,
    accountReviewUpdate,
    accountUpdate,
    phoneNumberNameUpdate,
    phoneNumberQualityUpdate,
    templateStatusWithAlert,
} from "../health/health-fields";
import type { FieldChange } from "./field-change";
import { applyMessages, applyUserPreferences } from "./messages-field";

import {
    templateCategoryUpdate,
    templateComponentsUpdate,
    templateQualityUpdate,
} from "../templates/template-fields";

export type { FieldChange } from "./field-change";

export type FieldHandler = (change: FieldChange) => Promise<void>;

/**
 * What a business's WhatsApp webhook change does, by its `field` (DEC-306).
 * Every field Saroh's app subscribes to has an entry, so a new one can't
 * arrive unhandled (U1 inbound and statuses, U3 templates, U9 health and
 * coexistence).
 */
export const FIELD_HANDLERS: Readonly<Record<string, FieldHandler>> = {
    messages: (change) => applyMessages(change),
    message_template_status_update: templateStatusWithAlert,
    message_template_quality_update: templateQualityUpdate,
    template_category_update: templateCategoryUpdate,
    message_template_components_update: templateComponentsUpdate,
    phone_number_quality_update: phoneNumberQualityUpdate,
    phone_number_name_update: phoneNumberNameUpdate,
    account_update: accountUpdate,
    account_review_update: accountReviewUpdate,
    account_alerts: accountAlerts,
    user_preferences: (change) => applyUserPreferences(change),
    history: applyHistory,
    smb_message_echoes: applyEchoes,
    smb_app_state_sync: applyStateSync,
};
