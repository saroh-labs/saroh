import {
    IsIn,
    IsISO8601,
    IsObject,
    IsOptional,
    IsString,
    MaxLength,
} from "class-validator";

import type { AudienceKind } from "./audience";
import { AUDIENCE_KINDS } from "./audience";

/**
 * A broadcast's fields (WA4). `variables` maps each template blank
 * ("body.1") to the customer's first name or a fixed text; the service
 * checks them against the template.
 */
export class SaveBroadcastDto {
    @IsString()
    @MaxLength(80)
    name!: string;

    @IsString()
    @MaxLength(40)
    templateId!: string;

    @IsIn(AUDIENCE_KINDS)
    audience!: AudienceKind;

    @IsOptional()
    @IsObject()
    variables?: Record<string, unknown>;
}

export class EstimateBroadcastDto {
    @IsIn(AUDIENCE_KINDS)
    audience!: AudienceKind;

    @IsString()
    @MaxLength(40)
    templateId!: string;
}

export class SendBroadcastDto {
    /** Later; left out, it goes now. */
    @IsOptional()
    @IsISO8601()
    at?: string;
}
