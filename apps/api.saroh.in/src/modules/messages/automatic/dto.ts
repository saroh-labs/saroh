import {
    IsBoolean,
    IsObject,
    IsOptional,
    IsString,
    MaxLength,
} from "class-validator";

/** One row's WhatsApp switch (WA5); the service checks the template and blanks. */
export class SaveAutomaticDto {
    @IsBoolean()
    enabled!: boolean;

    @IsOptional()
    @IsString()
    @MaxLength(40)
    templateId?: string;

    /** "body.1" → "first_name"; checked against the template and the row. */
    @IsOptional()
    @IsObject()
    variableMap?: Record<string, string>;
}
