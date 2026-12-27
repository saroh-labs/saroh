import { Controller, Delete, Get, HttpCode, Param, Post } from "@nestjs/common";

import { EmailStopsService } from "./email-stops.service";

/**
 * The stop page (saroh.app `/stop/<token>`) and mail apps' one-click
 * unsubscribe (`List-Unsubscribe-Post`) reach here. Under `/public/`, which
 * the origin guard exempts: a mail provider posts with no Origin.
 */
@Controller("public/email-stops")
export class EmailStopsController {
    constructor(private readonly stops: EmailStopsService) {}

    @Get(":token")
    read(@Param("token") token: string) {
        return this.stops.read(token);
    }

    @Post(":token")
    @HttpCode(200)
    stop(@Param("token") token: string) {
        return this.stops.stop(token);
    }

    @Delete(":token")
    undo(@Param("token") token: string) {
        return this.stops.undo(token);
    }
}
