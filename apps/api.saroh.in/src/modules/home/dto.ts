import { IsIn, IsString, Matches, MaxLength, MinLength } from "class-validator";

import type { DoneAction } from "./home-done";
import { DONE_ACTION_KEYS } from "./home-done";

/** A Needs-you row's id: its source's code, a colon, the row's own id. */
const NEED_ID = /^[A-Z][A-Z0-9_]*:[^\s]{1,200}$/;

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
