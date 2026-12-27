import { Type } from "class-transformer";
import {
    IsBoolean,
    IsIn,
    IsInt,
    IsISO8601,
    IsObject,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
    ValidateIf,
    ValidateNested,
} from "class-validator";

import {
    CREDITS,
    ENDED,
    MARKS,
    MEMBER_EMAIL,
    OWNER_NOTICE,
    WHO_MARKS,
    WINDOW_AFTER,
    WINDOW_BEFORE,
} from "./check-in-settings";

/** A change to check-in settings: only the fields that change. */
export class UpdateCheckInSettingsDto {
    @IsOptional() @IsBoolean() poster?: boolean;
    @IsOptional() @IsBoolean() ownCode?: boolean;
    @IsOptional() @IsBoolean() byHand?: boolean;
    @IsOptional() @IsBoolean() kiosk?: boolean;
    @IsOptional() @IsIn(MARKS) marks?: (typeof MARKS)[number];
    @IsOptional()
    @IsInt()
    @Min(WINDOW_BEFORE.min)
    @Max(WINDOW_BEFORE.max)
    windowBefore?: number;
    @IsOptional()
    @IsInt()
    @Min(WINDOW_AFTER.min)
    @Max(WINDOW_AFTER.max)
    windowAfter?: number;
    @IsOptional() @IsIn(WHO_MARKS) whoMarks?: (typeof WHO_MARKS)[number];
    @IsOptional() @IsIn(CREDITS) credits?: (typeof CREDITS)[number];
    @IsOptional()
    @IsIn(MEMBER_EMAIL)
    memberEmail?: (typeof MEMBER_EMAIL)[number];
    @IsOptional()
    @IsIn(OWNER_NOTICE)
    ownerNotice?: (typeof OWNER_NOTICE)[number];
    @IsOptional() @IsIn(ENDED) ended?: (typeof ENDED)[number];
    /** What members see: checked by `parseLook`. */
    @IsOptional() @IsObject() look?: Record<string, unknown>;
}

export class MarkDto {
    @ValidateIf((_, v) => v !== null)
    @IsIn(["ATTENDED", "NO_SHOW"])
    outcome!: "ATTENDED" | "NO_SHOW" | null;
}

export class JoinDto {
    @IsString() @MaxLength(64) serviceId!: string;
    @IsISO8601() startAt!: string;
    /** What the sheet said pays: that credit's id, or "none". */
    @IsOptional() @IsString() @MaxLength(64) uses?: string;
}

export class HandCheckInDto {
    @IsString() @MaxLength(64) contactId!: string;
    @IsOptional() @IsString() @MaxLength(64) bookingId?: string;
    @IsOptional() @ValidateNested() @Type(() => JoinDto) join?: JoinDto;
}

export class ScanDto {
    @IsOptional() @IsString() @MaxLength(64) k?: string;
    @IsOptional() @IsString() @MaxLength(64) t?: string;
    @IsOptional() @IsString() @MaxLength(64) choice?: string;
}

export class VisitsQueryDto {
    @IsOptional() @IsIn(["1"]) all?: "1";
}

export class PosterQueryDto {
    @IsOptional() @IsString() @MaxLength(64) k?: string;
    @IsOptional() @IsString() @MaxLength(64) t?: string;
}

export class TabletQueryDto {
    @IsString() @MaxLength(64) key!: string;
}
