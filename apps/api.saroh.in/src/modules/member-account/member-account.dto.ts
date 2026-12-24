import { IsBoolean, IsOptional } from "class-validator";

/** A change to what members see: only the switches that change. */
export class UpdateMemberAccountDto {
    @IsOptional() @IsBoolean() membership?: boolean;
    @IsOptional() @IsBoolean() visits?: boolean;
    @IsOptional() @IsBoolean() packs?: boolean;
    @IsOptional() @IsBoolean() invoices?: boolean;
    @IsOptional() @IsBoolean() payOnline?: boolean;
}
