import { Type } from "class-transformer";
import {
    ArrayMaxSize,
    IsArray,
    IsIn,
    IsObject,
    IsOptional,
    IsString,
    MaxLength,
    ValidateNested,
} from "class-validator";

import type { ButtonType, TemplateCategory } from "./template-rules";
import { BUTTON_TYPES, TEMPLATE_CATEGORIES } from "./template-rules";

/**
 * The builder's fields (WA3). The DTO only bounds sizes and kinds; Meta's
 * own rules, with a message per field, are `template-rules.ts`.
 */
export class TemplateButtonDto {
    @IsIn(BUTTON_TYPES)
    type!: ButtonType;

    @IsString()
    @MaxLength(100)
    text!: string;

    @IsOptional()
    @IsString()
    @MaxLength(2000)
    url?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    phone?: string;
}

export class CreateTemplateDto {
    @IsString()
    @MaxLength(512)
    label!: string;

    @IsIn(TEMPLATE_CATEGORIES)
    category!: TemplateCategory;

    @IsString()
    @MaxLength(10)
    language!: string;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    header?: string;

    @IsString()
    @MaxLength(2000)
    body!: string;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    footer?: string;

    /** An example per variable name; checked in `template-rules.ts`. */
    @IsOptional()
    @IsObject()
    examples?: Record<string, string>;

    @IsOptional()
    @IsArray()
    @ArrayMaxSize(20)
    @ValidateNested({ each: true })
    @Type(() => TemplateButtonDto)
    buttons?: TemplateButtonDto[];
}

/** Using one of Meta's library templates: its language, and a website or phone its buttons need. */
export class UseLibraryTemplateDto {
    @IsOptional()
    @IsString()
    @MaxLength(10)
    language?: string;

    @IsOptional()
    @IsString()
    @MaxLength(2000)
    url?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    phone?: string;
}
