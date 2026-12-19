import {
    IsInt,
    IsObject,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from "class-validator";

/**
 * A draft saved (U7). The document itself is checked by the block contract
 * (`parseBusinessDocument`) and its size in the service; `revision` is the
 * one the editor last read, so two people's saves can't overwrite each other.
 */
export class SaveEmailDraftDto {
    @IsObject()
    doc!: Record<string, unknown>;

    @IsInt()
    @Min(0)
    @Max(1_000_000_000)
    revision!: number;
}

/** A draft Look saved, checked by `emailLookSchema` in the service. */
export class SaveEmailLookDraftDto {
    @IsObject()
    look!: Record<string, unknown>;

    @IsInt()
    @Min(0)
    @Max(1_000_000_000)
    revision!: number;
}

/**
 * A test send: to the sender's own address, or to another member of this
 * business by their user id (never an address typed in).
 */
export class SendEmailTestDto {
    @IsOptional()
    @IsString()
    @MaxLength(64)
    memberUserId?: string;
}
