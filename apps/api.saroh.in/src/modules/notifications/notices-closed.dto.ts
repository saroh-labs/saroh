import { IsString, Matches } from "class-validator";

import { NOTICE_KEY } from "./notices-closed.service";

/** `POST /organizations/:id/me/notices-closed`: the closed notice's key (DEC-290). */
export class CloseNoticeDto {
    @IsString()
    @Matches(NOTICE_KEY)
    key!: string;
}
