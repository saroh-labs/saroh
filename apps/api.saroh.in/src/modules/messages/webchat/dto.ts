import { Transform } from "class-transformer";
import {
    IsBoolean,
    IsOptional,
    IsString,
    Matches,
    MaxLength,
    MinLength,
} from "class-validator";

import { GREETING_MAX, VISITOR_TEXT_MAX } from "./webchat";

const trim = ({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value;

/** Trimmed, and left empty means not given. */
const given = ({ value }: { value: unknown }) => {
    if (typeof value !== "string") return value;
    const t = value.trim();
    return t === "" ? undefined : t;
};

/** `PUT inbox/webchat`: the whole of WA13's form. */
export class SaveWebchatDto {
    @IsBoolean()
    on!: boolean;

    @Transform(trim)
    @IsString()
    @MinLength(1, { message: "Write a greeting." })
    @MaxLength(GREETING_MAX)
    greeting!: string;

    @IsBoolean()
    askName!: boolean;

    @IsBoolean()
    askContact!: boolean;

    @IsBoolean()
    offerWhatsApp!: boolean;
}

/** A visitor's message: plain text, shown as text, never HTML. */
export class VisitorMessageDto {
    @Transform(trim)
    @IsString()
    @MinLength(1, { message: "Write a message." })
    @MaxLength(VISITOR_TEXT_MAX)
    body!: string;
}

/** Starting a chat: the first message, and who to answer, both optional. */
export class StartChatDto extends VisitorMessageDto {
    @IsOptional()
    @Transform(given)
    @IsString()
    @MaxLength(80)
    name?: string;

    /** An email or a phone. */
    @IsOptional()
    @Transform(given)
    @IsString()
    @MaxLength(120)
    contact?: string;
}

export class ListChatQuery {
    /** The last message the widget has. */
    @IsOptional()
    @IsString()
    @Matches(/^[\w-]{1,40}$/)
    after?: string;
}
