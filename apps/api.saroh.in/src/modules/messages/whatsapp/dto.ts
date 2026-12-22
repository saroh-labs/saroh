import {
    IsBoolean,
    IsOptional,
    IsString,
    Matches,
    MaxLength,
} from "class-validator";

/** Meta's ids are digits; anything else never reaches the Graph URL. */
const GRAPH_ID = /^\d{1,32}$/;

/**
 * What Embedded Signup gave the browser (DEC-306, WA1): the code from
 * `FB.login`, and the ids from Meta's `WA_EMBEDDED_SIGNUP` message. The ids
 * are checked against Meta with the token the code buys, never trusted.
 */
export class ConnectWhatsAppDto {
    @IsString()
    @MaxLength(2048)
    code!: string;

    @Matches(GRAPH_ID)
    wabaId!: string;

    @Matches(GRAPH_ID)
    phoneNumberId!: string;

    @IsOptional()
    @Matches(GRAPH_ID)
    businessId?: string;

    /** Meta's FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING: the Business app stays on the number. */
    @IsOptional()
    @IsBoolean()
    coexistence?: boolean;
}

/** The developer path (`MESSAGES_MANUAL_CONNECT=1`): a pasted token and ids. */
export class ManualWhatsAppDto {
    @IsString()
    @MaxLength(1024)
    token!: string;

    @Matches(GRAPH_ID)
    wabaId!: string;

    @Matches(GRAPH_ID)
    phoneNumberId!: string;
}
