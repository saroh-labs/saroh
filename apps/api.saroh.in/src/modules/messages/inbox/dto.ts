import { Transform, Type } from "class-transformer";
import {
    IsIn,
    IsObject,
    IsOptional,
    IsString,
    Matches,
    MaxLength,
    MinLength,
    ValidateIf,
    ValidateNested,
} from "class-validator";

const trim = ({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value;

/** WhatsApp's own limit for a text message's body. */
export const TEXT_MAX = 4096;
/** A team note: as long as a site thread's message. */
export const NOTE_MAX = 2000;

export const INBOX_VIEWS = ["all", "mine", "unassigned"] as const;
export type InboxView = (typeof INBOX_VIEWS)[number];
export const CONVERSATION_STATUSES = ["OPEN", "DONE"] as const;
export type ConversationStatusWord = (typeof CONVERSATION_STATUSES)[number];
/**
 * SITE: a customer's thread from their account on the business's site;
 * WEBCHAT: a visitor's chat from the site's chat button (U12).
 */
export const INBOX_CHANNELS = ["WHATSAPP", "WEBCHAT", "SITE"] as const;
export type InboxChannel = (typeof INBOX_CHANNELS)[number];

/** `GET inbox/conversations`: every field arrives as text. */
export class ListConversationsQuery {
    @IsOptional()
    @IsIn(INBOX_VIEWS)
    view?: InboxView;

    @IsOptional()
    @IsIn(CONVERSATION_STATUSES)
    status?: ConversationStatusWord;

    @IsOptional()
    @IsIn(INBOX_CHANNELS)
    channel?: InboxChannel;

    /** The last row's key, as the previous page gave it. */
    @IsOptional()
    @IsString()
    @Matches(/^[\w-]{1,200}$/)
    cursor?: string;
}

export class SendTextDto {
    @Transform(trim)
    @IsString()
    @MinLength(1, { message: "Write a message" })
    @MaxLength(TEXT_MAX)
    body!: string;
}

export class SendTemplateDto {
    @IsString()
    @Matches(/^[\w-]{1,40}$/)
    templateId!: string;

    /** The template's details by name; checked against it in the service. */
    @IsOptional()
    @IsObject()
    variables?: Record<string, unknown>;
}

export class AddNoteDto {
    @Transform(trim)
    @IsString()
    @MinLength(1, { message: "Write the note" })
    @MaxLength(NOTE_MAX)
    body!: string;
}

export class UpdateConversationDto {
    /** Null: nobody. */
    @IsOptional()
    @ValidateIf((o: UpdateConversationDto) => o.assigneeUserId !== null)
    @IsString()
    @Matches(/^[\w-]{1,60}$/)
    assigneeUserId?: string | null;

    @IsOptional()
    @IsIn(CONVERSATION_STATUSES)
    status?: ConversationStatusWord;
}

class NewCustomerDto {
    @Transform(trim)
    @IsString()
    @MinLength(1, { message: "Give them a name." })
    @MaxLength(120)
    name!: string;

    @IsOptional()
    @Transform(trim)
    @IsString()
    @Matches(/^\+?[\d ()-]{7,24}$/, { message: "That isn't a phone number." })
    phone?: string;
}

/** `{ contactId }` or `{ newCustomer: { name, phone? } }`: one of the two. */
export class LinkConversationDto {
    @IsOptional()
    @IsString()
    @Matches(/^[\w-]{1,64}$/)
    contactId?: string;

    @IsOptional()
    @ValidateNested()
    @Type(() => NewCustomerDto)
    newCustomer?: NewCustomerDto;
}
