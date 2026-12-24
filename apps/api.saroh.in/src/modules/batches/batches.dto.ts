import {
    ArrayMaxSize,
    IsArray,
    IsBoolean,
    IsIn,
    IsInt,
    IsISO8601,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
    ValidateIf,
} from "class-validator";

import { CLASS_ACCESS } from "../subscriptions/class-access";
import {
    AHEAD_WEEKS,
    BATCH_DESCRIPTION_MAX,
    FREED_PLACE,
    PACKS,
    PLACES_LEFT,
    SKIP_HOURS,
} from "./batch-rules";

/** Make or change a batch: only the fields that change. */
export class BatchDto {
    @IsOptional() @IsString() @MaxLength(64) serviceId?: string;
    @IsOptional() @IsString() @MaxLength(80) name?: string;
    @IsOptional()
    @ValidateIf((_o, v) => v !== null)
    @IsString()
    @MaxLength(BATCH_DESCRIPTION_MAX)
    description?: string | null;
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(7)
    @IsInt({ each: true })
    @Min(0, { each: true })
    @Max(6, { each: true })
    days?: number[];
    @IsOptional() @IsInt() @Min(0) @Max(1439) startMinute?: number;
    @IsOptional()
    @ValidateIf((_o, v) => v !== null)
    @IsString()
    @MaxLength(64)
    staffId?: string | null;
    @IsOptional() @IsInt() @Min(1) @Max(1000) places?: number;
    @IsOptional() @IsBoolean() openForSingles?: boolean;
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(100)
    @IsString({ each: true })
    @MaxLength(64, { each: true })
    planIds?: string[];
    @IsOptional()
    @ValidateIf((_o, v) => v !== null)
    @IsIn(PLACES_LEFT)
    placesLeft?: string | null;
    @IsOptional()
    @ValidateIf((_o, v) => v !== null)
    @IsBoolean()
    pickDays?: boolean | null;
    @IsOptional()
    @ValidateIf((_o, v) => v !== null)
    @IsBoolean()
    approval?: boolean | null;
    @IsOptional()
    @ValidateIf((_o, v) => v !== null)
    @IsIn(FREED_PLACE)
    freedPlace?: string | null;
}

export class BatchCheckDto {
    @IsString() @MaxLength(64) serviceId!: string;
    @IsArray()
    @ArrayMaxSize(7)
    @IsInt({ each: true })
    @Min(0, { each: true })
    @Max(6, { each: true })
    days!: number[];
    @IsInt() @Min(0) @Max(1439) startMinute!: number;
    @IsOptional()
    @ValidateIf((_o, v) => v !== null)
    @IsString()
    @MaxLength(64)
    staffId?: string | null;
}

export class UpdateBatchSettingsDto {
    @IsOptional() @IsIn(PLACES_LEFT) placesLeft?: (typeof PLACES_LEFT)[number];
    @IsOptional() @IsBoolean() dropInPrice?: boolean;
    @IsOptional() @IsBoolean() pickDays?: boolean;
    @IsOptional() @IsBoolean() approval?: boolean;
    @IsOptional() @IsIn(PACKS) packs?: (typeof PACKS)[number];
    @IsOptional() @IsBoolean() singlesFill?: boolean;
    @IsOptional() @IsIn(SKIP_HOURS) skipHours?: number;
    @IsOptional() @IsIn(AHEAD_WEEKS) aheadWeeks?: number;
    @IsOptional() @IsIn(FREED_PLACE) freedPlace?: (typeof FREED_PLACE)[number];
}

export class DecideDto {
    @IsBoolean() approve!: boolean;
}

export class PlanAccessDto {
    @IsIn(CLASS_ACCESS) access!: (typeof CLASS_ACCESS)[number];
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(100)
    @IsString({ each: true })
    @MaxLength(64, { each: true })
    serviceIds?: string[];
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(100)
    @IsString({ each: true })
    @MaxLength(64, { each: true })
    batchIds?: string[];
}

/** A member joining (or waiting for) a batch from the site. */
export class JoinBatchDto {
    @IsArray()
    @ArrayMaxSize(7)
    @IsInt({ each: true })
    @Min(0, { each: true })
    @Max(6, { each: true })
    days!: number[];
    @IsISO8601({ strict: true }) @MaxLength(10) startsOn!: string;
    @IsIn(["MEMBERSHIP", "PACK"]) pay!: "MEMBERSHIP" | "PACK";
    @IsString() @MaxLength(64) creditId!: string;
}
