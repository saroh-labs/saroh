import { Transform, Type } from "class-transformer";
import {
    IsOptional,
    IsString,
    Matches,
    MaxLength,
    MinLength,
    ValidateNested,
} from "class-validator";

const trim = ({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value;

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
