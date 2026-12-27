import { IsIn, IsString, Matches, MaxLength, MinLength } from "class-validator";

import { MODULE_KEYS } from "../capabilities/module-keys";
import type { DoneAction } from "./home-done";
import { DONE_ACTION_KEYS } from "./home-done";

/**
 * A Needs-you row's id: its source's code, a colon, the row's own id. Every
 * source's code starts with its module's key (or SOCIAL), so a made-up
 * code is refused (security review L1, 20 Dec).
 */
export const NEED_ID = new RegExp(
    `^(?:${[...MODULE_KEYS, "SOCIAL"].join("|")})_[A-Z0-9_]+:[^\\s]{1,200}$`,
);

/** Snooze a row till tomorrow (DEC-307). */
export class SnoozeNeedDto {
    @IsString()
    @Matches(NEED_ID)
    needId!: string;
}

/** A Home action finished (DEC-307's done today). */
export class RecordDoneDto {
    @IsIn(DONE_ACTION_KEYS)
    action!: DoneAction;

    @IsString()
    @Matches(NEED_ID)
    needId!: string;

    @IsString()
    @MinLength(1)
    @MaxLength(200)
    recordId!: string;

    @IsString()
    @MinLength(1)
    @MaxLength(200)
    label!: string;
}
