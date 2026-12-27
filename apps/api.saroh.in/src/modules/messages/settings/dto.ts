import { Transform } from "class-transformer";
import {
    ArrayMaxSize,
    IsArray,
    IsBoolean,
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Matches,
    Max,
    MaxLength,
    Min,
    MinLength,
    ValidateIf,
} from "class-validator";

const trim = ({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value;
const trimToNull = ({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() || null : value;
/** "/Trial " and "trial" are one shortcut: kept without the slash, lower case. */
const shortcutOf = ({ value }: { value: unknown }) =>
    typeof value === "string"
        ? value.trim().replace(/^\/+/, "").toLowerCase()
        : value;

const SHORTCUT = /^[a-z0-9][a-z0-9_-]{0,29}$/;
const SHORTCUT_WORDS = "A shortcut is 1 to 30 letters, digits, - or _";
/** WhatsApp's own limit for a text message's body. */
export const QUICK_REPLY_MAX = 4096;

export class CreateQuickReplyDto {
    @Transform(shortcutOf)
    @IsString()
    @Matches(SHORTCUT, { message: SHORTCUT_WORDS })
    shortcut!: string;

    @Transform(trim)
    @IsString()
    @MinLength(1, { message: "Write the reply" })
    @MaxLength(QUICK_REPLY_MAX)
    body!: string;
}

export class UpdateQuickReplyDto {
    @IsOptional()
    @Transform(shortcutOf)
    @IsString()
    @Matches(SHORTCUT, { message: SHORTCUT_WORDS })
    shortcut?: string;

    @IsOptional()
    @Transform(trim)
    @IsString()
    @MinLength(1, { message: "Write the reply" })
    @MaxLength(QUICK_REPLY_MAX)
    body?: string;
}

export const ASSIGN_MODES = ["NONE", "ROTATION", "STICKY"] as const;
export type AssignMode = (typeof ASSIGN_MODES)[number];

/** The longest wait before the team hears of an unanswered chat: a day. */
export const ALERT_MAX_MINUTES = 1440;

/** The whole of a business's inbox settings; `alertAfterMinutes` null: no alert. */
export class MessagesSettingsDto {
    @IsIn(ASSIGN_MODES)
    assignMode!: AssignMode;

    @ValidateIf((o: MessagesSettingsDto) => o.alertAfterMinutes !== null)
    @IsInt()
    @Min(1)
    @Max(ALERT_MAX_MINUTES)
    alertAfterMinutes!: number | null;

    @IsBoolean()
    awayOn!: boolean;

    @IsOptional()
    @Transform(trimToNull)
    @IsString()
    @MaxLength(1000)
    awayMessage?: string | null;

    /** People who get no new chats (WA16); left out: unchanged. */
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(500)
    @IsString({ each: true })
    @MaxLength(64, { each: true })
    notInRotation?: string[];
}
