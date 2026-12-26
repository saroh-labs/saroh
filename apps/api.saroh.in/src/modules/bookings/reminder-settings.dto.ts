import {
    IsBoolean,
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
    ValidateIf,
} from "class-validator";

import {
    AFTER_FREE_CANCEL,
    FREE_CANCEL_HOURS,
    OWN_LINE_MAX,
    REMINDER_CHANNELS,
    REMINDER_LINKS,
} from "./reminder-settings";

/**
 * One change on Bookings › Reminders (DEC-312, DEC-314): any of the
 * choices, each saved as it is made. The hours are checked together in
 * `mergeReminderSettings`.
 */
export class UpdateReminderSettingsDto {
    @IsOptional()
    @IsIn(REMINDER_LINKS)
    links?: string;

    @IsOptional()
    @IsIn(AFTER_FREE_CANCEL)
    afterFreeCancel?: string;

    @IsOptional() @IsBoolean() showAddress?: boolean;
    @IsOptional() @IsBoolean() showCoach?: boolean;
    @IsOptional() @IsBoolean() showOwnLine?: boolean;
    @IsOptional() @IsBoolean() stopLink?: boolean;
    @IsOptional() @IsBoolean() dayBeforeClasses?: boolean;
    @IsOptional() @IsBoolean() dayBeforeOneToOne?: boolean;
    @IsOptional() @IsBoolean() soonClasses?: boolean;
    @IsOptional() @IsBoolean() soonOneToOne?: boolean;

    @IsOptional()
    @ValidateIf((_, v) => v !== null)
    @IsString()
    @MaxLength(OWN_LINE_MAX)
    ownLine?: string | null;

    @IsOptional() @IsIn(REMINDER_CHANNELS) dayBeforeChannel?: string;
    @IsOptional() @IsIn(REMINDER_CHANNELS) soonChannel?: string;
    @IsOptional() @IsIn(REMINDER_CHANNELS) endingChannel?: string;

    @IsOptional() @IsInt() @Min(0) @Max(23) fromHour?: number;
    @IsOptional() @IsInt() @Min(1) @Max(24) untilHour?: number;

    /** The free-cancel rule itself (`BookingRules.freeCancelHours`). */
    @IsOptional()
    @IsIn(FREE_CANCEL_HOURS)
    freeCancelHours?: number;
}
