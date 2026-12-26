import type { OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { forwardRef, Module } from "@nestjs/common";

import { env } from "../../env";
import { BookingsModule } from "../bookings/bookings.module";
import { CapabilitiesModule } from "../capabilities/capabilities.module";
import { JobHandlerRegistry } from "../jobs/job-handler.registry";
import { JobsModule } from "../jobs/jobs.module";
import { OrganizationsModule } from "../organizations/organizations.module";
import { SiteAccountsModule } from "../site-accounts/site-accounts.module";
import { BATCH_BOOK_TYPE, BatchBookHandler } from "./batch-book";
import { BATCH_OFFER_TYPE, BatchOfferHandler } from "./batch-offer";
import {
    AccountBatchesController,
    BatchesController,
    PublicBatchesController,
} from "./batches.controller";
import { BatchesService } from "./batches.service";
import { MemberBatchesService } from "./member-batches";

const CHAIN_CHECK_MS = 15 * 60_000;

/** Batches, and memberships that include classes (DEC-315). */
@Module({
    imports: [
        BookingsModule,
        SiteAccountsModule,
        CapabilitiesModule,
        JobsModule,
        forwardRef(() => OrganizationsModule),
    ],
    controllers: [
        BatchesController,
        PublicBatchesController,
        AccountBatchesController,
    ],
    providers: [
        BatchesService,
        MemberBatchesService,
        BatchBookHandler,
        BatchOfferHandler,
    ],
    exports: [BatchesService],
})
export class BatchesModule implements OnModuleInit, OnModuleDestroy {
    private chainCheck?: ReturnType<typeof setInterval>;

    constructor(
        private readonly registry: JobHandlerRegistry,
        private readonly book: BatchBookHandler,
        private readonly offer: BatchOfferHandler,
    ) {}

    async onModuleInit(): Promise<void> {
        this.registry.register(BATCH_BOOK_TYPE, this.book.handle);
        this.registry.register(BATCH_OFFER_TYPE, this.offer.handle);
        if (env.NODE_ENV === "test") return;
        await this.book.schedule(new Date());
        this.chainCheck = setInterval(() => {
            void this.book.ensureScheduled();
        }, CHAIN_CHECK_MS);
        this.chainCheck.unref();
    }

    onModuleDestroy(): void {
        clearInterval(this.chainCheck);
    }
}
